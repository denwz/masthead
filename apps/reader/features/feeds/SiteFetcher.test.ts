import { afterEach, describe, expect, it, jest } from "@jest/globals";

import type { Fetcher } from "../edition/EditionSource";
import { documentLimits, fetchDocument, type FetchedDocument } from "./FetchDocument";
import { siteFetcher } from "./SiteFetcher.web";

type Asked = { slowpaperAsks: { url: string; maxBytes: number } };

const url = "https://courier.example/feed";
const pageGlobals = ["document", "window", "location"] as const;

/** A page as the browser gives it, with a button that answers from `answers`, or without one. */
function openPage(answers?: Record<string, unknown>): string[] {
  const asked: string[] = [];
  const postMessage = ({ slowpaperAsks }: Asked, _origin: string, [port]: MessagePort[]): void => {
    asked.push(slowpaperAsks.url);
    port?.postMessage(answers?.[slowpaperAsks.url]);
  };
  const dataset = answers === undefined ? {} : { slowpaperButton: "0.1.0" };
  Object.assign(globalThis, {
    document: { documentElement: { dataset } },
    window: { postMessage },
    location: { origin: "http://localhost:8092" },
  });
  return asked;
}

function ask(): Promise<FetchedDocument> {
  const limits = { ...documentLimits, timeoutMs: 500 };
  return fetchDocument(url, { limits, userAgent: "Slowpaper/1.0", declinedSites: [], fetchImpl: siteFetcher });
}

const before = pageGlobals.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);

afterEach(() => {
  jest.restoreAllMocks();
  for (const [name, descriptor] of before) {
    Reflect.deleteProperty(globalThis, name);
    if (descriptor !== undefined) {
      Object.defineProperty(globalThis, name, descriptor);
    }
  }
});

describe("a site asked in a browser", () => {
  it("is read through the button, in the letters it is written in", async () => {
    openPage({
      [url]: { status: 200, headers: { "content-type": "text/xml; charset=iso-8859-9" }, body: btoa("\xfe") },
    });
    expect(await ask()).toEqual({ kind: "fetched", url, body: "ş" });
  });

  it("has each address it leads to checked before the button asks for it", async () => {
    const asked = openPage({ [url]: { status: 302, headers: { location: "https://192.168.1.1/reboot" }, body: "" } });
    expect(await ask()).toMatchObject({ kind: "refused" });
    expect(asked).toEqual([url]);
  });

  it("is unreachable when the button couldn't ask it", async () => {
    openPage({ [url]: { failed: "TypeError: Failed to fetch" } });
    expect(await ask()).toMatchObject({ kind: "unreachable" });
  });

  it("is asked by the browser itself without the button", async () => {
    openPage();
    const byBrowser = jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response("<rss/>"));
    expect(await ask()).toEqual({ kind: "fetched", url, body: "<rss/>" });
    expect((byBrowser as jest.Mock<Fetcher>).mock.calls[0]?.[0]).toBe(url);
  });
});
