import type { Article } from "../Domain.ts";

export const hour = 60 * 60 * 1000;
export const start = Date.UTC(2027, 2, 27, 5, 0);

/** An article with plain defaults; tests override only what they are about. */
export function article(overrides: Partial<Article> & Pick<Article, "id">): Article {
  return {
    sourceId: "source-a",
    canonicalUrl: `https://news.example/${overrides.id}`,
    title: `Headline ${overrides.id}`,
    standfirst: null,
    excerptTruncated: false,
    byline: null,
    imageUrl: null,
    imageWidth: null,
    publishedAt: start,
    firstSeenAt: start,
    ...overrides,
  };
}

/** A repeatable shuffle (mulberry32), so order-independence tests fail the same way every run. */
export function shuffled<T>(items: readonly T[], seed: number): T[] {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
  };
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(next() * (index + 1));
    [result[index], result[other]] = [result[other] as T, result[index] as T];
  }
  return result;
}
