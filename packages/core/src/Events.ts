import { articleText } from "./ArticleText.ts";
import { constants } from "./Constants.ts";
import type { Article, Story } from "./Domain.ts";
import { namesInHeadlines, nameOthers } from "./Names.ts";
import { byFirstSeen, compareText } from "./Order.ts";
import { isSamePublisher } from "./Publishers.ts";
import { printedCopiesOf } from "./SuggestedSites.ts";
import { tokens } from "./Text.ts";

const { event } = constants;

/** A Story as joining sees it: its first article, and that article's words by how much each tells. */
type Entry = {
  story: Story;
  first: Article;
  headline: Set<string>;
  /** The names in the headline. */
  names: Set<string>;
  words: Set<string>;
  weights: Map<string, number>;
};
type Pair = { a: Entry; b: Entry; similarity: number; samePublisher: boolean };

function listUnder(lists: Map<string, Entry[]>, key: string, entry: Entry): void {
  const list = lists.get(key);
  if (list === undefined) {
    lists.set(key, [entry]);
  } else {
    list.push(entry);
  }
}

/** The part of a word that is compared. */
function startOf(word: string): string {
  return word.slice(0, event.wordLetters);
}

function wordsIn(text: string): Set<string> {
  return new Set(
    tokens(text)
      .filter((word) => word.length >= event.minLetters)
      .map(startOf),
  );
}

/** Weighs words by how few of these stories hold them, scaled so that a dot product is a cosine. */
function weighed(entries: Entry[], holders: ReadonlyMap<string, Entry[]>): void {
  for (const entry of entries) {
    const raw = [...entry.words].map((word): [string, number] => {
      const rarity = Math.log(1 + entries.length / (holders.get(word) as Entry[]).length);
      return [word, entry.headline.has(word) ? 2 * rarity : rarity];
    });
    const length = Math.hypot(...raw.map(([, weight]) => weight));
    entry.weights = new Map(raw.map(([word, weight]) => [word, weight / length]));
  }
}

/** How alike the words of two stories are, from 0 to 1. */
function similarity(a: Entry, b: Entry): number {
  let sum = 0;
  for (const [word, weight] of a.weights) {
    sum += weight * (b.weights.get(word) ?? 0);
  }
  return sum;
}

/** Every two stories that look like one event: those of different publishers first, then the most alike. */
function likelyPairs(
  entries: readonly Entry[],
  holders: ReadonlyMap<string, Entry[]>,
  language: string,
  publishers?: ReadonlyMap<string, string>,
): Pair[] {
  const mostHolders = Math.max(event.tellingStories, event.tellingShare * entries.length);
  const pairs: Pair[] = [];
  for (const a of entries) {
    const telling = new Map<Entry, number>();
    for (const word of a.words) {
      const others = holders.get(word) as Entry[];
      if (others.length > mostHolders) {
        continue;
      }
      for (const b of others) {
        if (a.headline.has(word) || b.headline.has(word)) {
          telling.set(b, (telling.get(b) ?? 0) + 1);
        }
      }
    }
    for (const [b, count] of telling) {
      if (
        count >= event.minTellingWords &&
        compareText(a.story.key, b.story.key) < 0 &&
        [...a.words].filter((word) => b.words.has(word)).length >= event.minSharedWords &&
        Math.abs(a.first.publishedAt - b.first.publishedAt) <= constants.clusterWindowMs &&
        !nameOthers(a, b, language)
      ) {
        const samePublisher = isSamePublisher(a.first, b.first, publishers);
        pairs.push({ a, b, similarity: similarity(a, b), samePublisher });
      }
    }
  }
  return pairs
    .filter((pair) => pair.similarity >= event.minSimilarity)
    .sort(
      (one, other) =>
        Number(one.samePublisher) - Number(other.samePublisher) ||
        other.similarity - one.similarity ||
        compareText(one.a.story.key, other.a.story.key) ||
        compareText(one.b.story.key, other.b.story.key),
    );
}

function isShared(group: readonly Entry[], publishers?: ReadonlyMap<string, string>): boolean {
  return group.some((entry) => !isSamePublisher(entry.first, (group[0] as Entry).first, publishers));
}

/**
 * Joins the most alike first. A group takes another in only when most of their stories are alike, so that a
 * round-up of the news doesn't chain two events.
 * Two stories of one publisher join only around an event that another publisher has too: by themselves they may share
 * a template, such as twelve horoscopes.
 */
function grouped(
  entries: readonly Entry[],
  pairs: readonly Pair[],
  language: string,
  publishers?: ReadonlyMap<string, string>,
): Set<Entry[]> {
  const groupOf = new Map(entries.map((entry) => [entry, [entry]]));
  for (const { a, b, samePublisher } of pairs) {
    const group = groupOf.get(a) as Entry[];
    const other = groupOf.get(b) as Entry[];
    if (group === other || (samePublisher && !isShared(group, publishers) && !isShared(other, publishers))) {
      continue;
    }
    if (group.some((one) => other.some((two) => nameOthers(one, two, language)))) {
      continue;
    }
    const between = group.flatMap((one) => other.map((two) => similarity(one, two)));
    const alike = between.filter((value) => value >= event.groupSimilarity);
    if (alike.length >= event.groupShare * between.length) {
      group.push(...other);
      other.forEach((entry) => groupOf.set(entry, group));
    }
  }
  return new Set(groupOf.values());
}

/**
 * One Story for a group, or none when the last Editions told the event and nothing is new. When something is, only the
 * new articles stay, so the paper doesn't show yesterday's; the others still tell how many publishers have the event.
 */
function toldAgain(group: readonly Entry[], wasPrinted: (article: Article) => boolean, newAfter: number): Story[] {
  const [first] = group as [Entry];
  const articles = group.flatMap((entry) => entry.story.articles).sort(byFirstSeen);
  const fresh = articles.filter((article) => article.firstSeenAt > newAfter && !wasPrinted(article));
  if (fresh.length === 0 && articles.some(wasPrinted)) {
    return [];
  }
  const told = fresh.length > 0 ? fresh : articles;
  const isAll = told.length === articles.length;
  if (group.length === 1 && isAll) {
    return [first.story];
  }
  return [{ key: (told[0] as Article).id, articles: told, ...(isAll ? {} : { event: articles }) }];
}

/**
 * Joins Stories about one event, within one language, across the sources of one Paper (spec 022, item 7). It runs on
 * the reader's phone, because only the phone has their feeds. A story without a known language stays by itself.
 * `printed` holds what the last Editions printed, so that an event isn't told again from another publisher. The result
 * is the same whatever order the Stories come in.
 */
export function joinEvents(
  stories: readonly Story[],
  languageOf: (article: Article) => string | null,
  newAfter: number,
  printed: readonly Article[] = [],
  publishers?: ReadonlyMap<string, string>,
): Story[] {
  const wasPrinted = printedCopiesOf(printed);
  const known = new Set(stories.flatMap((story) => story.articles.map((article) => article.id)));
  const before = printed.filter((article) => !known.has(article.id));
  const joined: Story[] = [];
  const byLanguage = new Map<string, Entry[]>();
  const all = [...stories, ...before.map((article) => ({ key: article.id, articles: [article] }))];
  for (const story of all.sort((a, b) => compareText(a.key, b.key))) {
    const first = story.articles[0] as Article;
    const entry: Entry = {
      story,
      first,
      headline: wordsIn(first.title),
      names: new Set(),
      words: wordsIn(articleText(first).slice(0, event.textCharacters)),
      weights: new Map(),
    };
    const language = languageOf(first)?.toLowerCase().split("-")[0];
    if (language === undefined) {
      joined.push(...toldAgain([entry], wasPrinted, newAfter));
    } else {
      listUnder(byLanguage, language, entry);
    }
  }
  for (const [language, entries] of byLanguage) {
    const holders = new Map<string, Entry[]>();
    for (const entry of entries) {
      for (const word of entry.words) {
        listUnder(holders, word, entry);
      }
    }
    weighed(entries, holders);
    const texts = entries.map(({ first: { title, standfirst } }) => ({
      title,
      summary: (standfirst ?? "").slice(0, event.textCharacters),
    }));
    namesInHeadlines(texts, language, startOf).forEach((names, index) => {
      (entries[index] as Entry).names = names;
    });
    const pairs = likelyPairs(entries, holders, language, publishers);
    for (const group of grouped(entries, pairs, language, publishers)) {
      joined.push(...toldAgain(group, wasPrinted, newAfter));
    }
  }
  return joined;
}
