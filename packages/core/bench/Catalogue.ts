import type { Article, Paper, PaperSource, Rule } from "../src/Domain.ts";
import { seededRandom } from "../src/testing/Builders.ts";

/**
 * A synthetic catalogue for the benchmark (spec 003, item 11), repeatable from its seed. Events are
 * reported by 1 to 6 sources in overlapping words, and a few words are common across the whole
 * catalogue, so clustering does the work it would do on real news.
 */
export type CatalogueOptions = {
  seed: number;
  sources: number;
  start: number;
  hours: number;
  articles: number;
};

const hour = 60 * 60 * 1000;
const syllables =
  "ba be bi bo bu da de di do du ka ke ki ko ku la le li lo lu ma me mi mo mu na ne ni no nu ra re ri ro ru sa se si so su ta te ti to tu va ve vi vo vu".split(
    " ",
  );
/** Most events are reported by one or two sources; a few by up to six. */
const coverageWeights = [0.4, 0.25, 0.15, 0.1, 0.06, 0.04];

export type Generator = {
  random: () => number;
  pick: <T>(items: readonly T[]) => T;
  vocabulary: string[];
  /** A word, common ones far more often than rare ones. */
  commonWord: () => string;
};

export function generator(seed: number): Generator {
  const random = seededRandom(seed);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
  const vocabulary = Array.from({ length: 20_000 }, (_, index) => {
    const length = 2 + (index % 3);
    return Array.from({ length }, () => pick(syllables)).join("") + String.fromCharCode(97 + (index % 26));
  });
  const commonWord = (): string => vocabulary[Math.floor(vocabulary.length * random() ** 2)] as string;
  return { random, pick, vocabulary, commonWord };
}

function coverage(random: () => number): number {
  let roll = random();
  for (const [index, weight] of coverageWeights.entries()) {
    roll -= weight;
    if (roll < 0) {
      return index + 1;
    }
  }
  return coverageWeights.length;
}

type Event = { name: string; topic: string[]; publishedAt: number };

function sample(words: readonly string[], count: number, random: () => number): string[] {
  return [...words].sort(() => random() - 0.5).slice(0, count);
}

/** Articles from `sourceIds` about events that start between `start` and `start + hours`. */
export function articlesFor(
  gen: Generator,
  sourceIds: readonly string[],
  options: Omit<CatalogueOptions, "seed" | "sources"> & { idPrefix: string },
): Article[] {
  const { random, pick, vocabulary, commonWord } = gen;
  const articles: Article[] = [];
  const reportOn = (event: Event): void => {
    for (let copy = coverage(random); copy > 0 && articles.length < options.articles; copy -= 1) {
      const id = `${options.idPrefix}${articles.length}`;
      const publishedAt = event.publishedAt + Math.floor(random() * 6 * hour);
      articles.push({
        id,
        sourceId: pick(sourceIds),
        canonicalUrl: `https://source.example/${id}`,
        title: [event.name, ...sample(event.topic, 5, random)].join(" "),
        standfirst: [...sample(event.topic, 6, random), ...Array.from({ length: 4 }, commonWord), event.name].join(" "),
        excerptTruncated: random() < 0.1,
        byline: null,
        imageUrl: random() < 0.6 ? `https://images.example/${id}.jpg` : null,
        imageWidth: 1200,
        publishedAt,
        firstSeenAt: publishedAt + Math.floor(random() * hour),
      });
    }
  };
  while (articles.length < options.articles) {
    reportOn({
      name: pick(vocabulary.slice(10_000)),
      topic: Array.from({ length: 8 }, commonWord),
      publishedAt: options.start + Math.floor(random() * options.hours * hour),
    });
  }
  return articles;
}

/** A Paper of 15 of the catalogue's sources in 5 Sections, with a few rules, like a reader's own. */
export function paperFor(gen: Generator, sourceIds: readonly string[], index: number): Paper {
  const { random, commonWord } = gen;
  const sections = [6, 6, 5, 5, 4].map((budget, position) => ({
    id: `section-${position}`,
    name: `Section ${position + 1}`,
    budget,
  }));
  const chosen = sample(sourceIds, 15, random);
  const sources: PaperSource[] = chosen.map((sourceId, position) => ({
    sourceId,
    trust: (["trusted", "normal", "normal", "occasional"] as const)[position % 4] as PaperSource["trust"],
    sectionId: sections[position % sections.length]?.id ?? null,
  }));
  const rules: Rule[] = [
    { kind: "section_keyword", sectionId: "section-3", keyword: commonWord() },
    { kind: "section_keyword", sectionId: "section-4", keyword: commonWord() },
    { kind: "exclude_keyword", keyword: commonWord() },
    { kind: "mute_source", sourceId: chosen[14] as string },
  ];
  return {
    id: `paper-${index}`,
    name: `Paper ${index}`,
    sections,
    sources,
    rules,
    deliveryTime: "06:30",
    timezone: "Europe/London",
  };
}
