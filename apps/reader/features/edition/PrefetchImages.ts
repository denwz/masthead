import type { EditionBundle } from "@slowpaper/core";

/** Images fetched at once, so prefetching never crowds out the Edition the reader is scrolling. */
export const prefetchConcurrency = 3;

/** Every image the Edition prints, once each. */
export function imageUrlsOf(bundle: EditionBundle): string[] {
  const items = [...bundle.edition.frontPage, ...bundle.edition.sections.flatMap((section) => section.items)];
  const urls = items.flatMap((item) => (item.article.imageUrl === null ? [] : [item.article.imageUrl]));
  return [...new Set(urls)];
}

/**
 * Keeps an Edition's images in the disk cache, so they show offline (spec 005, item 6). An image that
 * cannot be fetched is noted and left: the screen shows the paper-coloured well in its place.
 */
export async function prefetchImages(
  bundle: EditionBundle,
  prefetch: (url: string) => Promise<boolean>,
  note: (message: string, cause?: unknown) => void,
): Promise<{ cached: number; missed: number }> {
  const queue = imageUrlsOf(bundle);
  const counts = { cached: 0, missed: 0 };
  async function worker(): Promise<void> {
    for (let url = queue.shift(); url !== undefined; url = queue.shift()) {
      let cached: boolean;
      try {
        cached = await prefetch(url);
      } catch (cause) {
        note(`An image could not be kept for offline reading: ${url}`, cause);
        cached = false;
      }
      if (cached) {
        counts.cached += 1;
      } else {
        counts.missed += 1;
      }
    }
  }
  await Promise.all(Array.from({ length: prefetchConcurrency }, worker));
  return counts;
}
