import type { Article, Paper, Story } from "../Domain.ts";

export const hour = 60 * 60 * 1000;
export const start = Date.UTC(2027, 2, 27, 5, 0);

/** An article with plain defaults; tests override only what they are about. */
export function article(overrides: Partial<Article> & Pick<Article, "id">): Article {
  return {
    sourceId: "source-a",
    canonicalUrl: `https://${overrides.sourceId ?? "source-a"}.example/${overrides.id}`,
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

/** A repeatable source of numbers in [0, 1) (mulberry32), for shuffles and synthetic catalogues. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** A repeatable shuffle, so order-independence tests fail the same way every run. */
export function shuffled<T>(items: readonly T[], seed: number): T[] {
  const next = seededRandom(seed);
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(next() * (index + 1));
    [result[index], result[other]] = [result[other] as T, result[index] as T];
  }
  return result;
}

/** A Paper with three Sections and plain sources; tests override only what they are about. */
export function paper(overrides: Partial<Paper> = {}): Paper {
  return {
    id: "paper-1",
    name: "The Test Paper",
    sections: [
      { id: "world", name: "World", budget: 6 },
      { id: "tech", name: "Technology", budget: 3 },
      { id: "quiet", name: "Quiet", budget: 2 },
    ],
    sources: [
      { sourceId: "trusted-world", trust: "trusted", sectionId: "world" },
      { sourceId: "normal-world", trust: "normal", sectionId: "world" },
      { sourceId: "occasional-tech", trust: "occasional", sectionId: "tech" },
      { sourceId: "unassigned", trust: "normal", sectionId: null },
    ],
    rules: [],
    deliveryTime: "06:30",
    timezone: "Europe/London",
    ...overrides,
  };
}

export function story(key: string, articles: Article[]): Story {
  return { key, articles };
}
