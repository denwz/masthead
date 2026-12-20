import { describe, expect, it } from "@jest/globals";
import { type EditionBundle, parseEditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";

import { imageUrlsOf, prefetchConcurrency, prefetchImages } from "./PrefetchImages";

const parsed = parseEditionBundle(fixture);
if (!parsed.ok) {
  throw new Error(parsed.reason);
}
const bundle: EditionBundle = parsed.bundle;

describe("imageUrlsOf", () => {
  it("lists every image the Edition prints, once each", () => {
    const urls = imageUrlsOf(bundle);
    const items = [...bundle.edition.frontPage, ...bundle.edition.sections.flatMap((section) => section.items)];
    const withImages = items.filter((item) => item.article.imageUrl !== null);
    expect(urls.length).toBeGreaterThan(0);
    expect(new Set(urls).size).toBe(urls.length);
    expect(new Set(urls)).toEqual(new Set(withImages.map((item) => item.article.imageUrl)));
  });

  it("counts an image shared by two stories once", () => {
    const [first, second] = bundle.edition.frontPage;
    if (first === undefined || second === undefined) {
      throw new Error("The fixture's front page has a lead and secondary stories");
    }
    const shared = { ...second, article: { ...second.article, imageUrl: first.article.imageUrl } };
    const doubled = { ...bundle, edition: { ...bundle.edition, frontPage: [first, shared], sections: [] } };
    expect(imageUrlsOf(doubled)).toEqual([first.article.imageUrl]);
  });
});

describe("prefetchImages", () => {
  it("keeps every image, a few at a time", async () => {
    let inFlight = 0;
    let most = 0;
    const prefetch = async (): Promise<boolean> => {
      inFlight += 1;
      most = Math.max(most, inFlight);
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 1);
      });
      inFlight -= 1;
      return true;
    };
    const counts = await prefetchImages(bundle, prefetch, () => undefined);
    expect(counts).toEqual({ cached: imageUrlsOf(bundle).length, missed: 0 });
    expect(most).toBe(prefetchConcurrency);
  });

  it("goes on past images it cannot keep, and notes the ones that throw", async () => {
    const urls = imageUrlsOf(bundle);
    const noted: string[] = [];
    const prefetch = async (url: string): Promise<boolean> => {
      if (url === urls[0]) {
        throw new Error("host unreachable");
      }
      return url !== urls[1];
    };
    const counts = await prefetchImages(bundle, prefetch, (message) => noted.push(message));
    expect(counts).toEqual({ cached: urls.length - 2, missed: 2 });
    expect(noted).toEqual([`An image could not be kept for offline reading: ${urls[0]}`]);
  });
});
