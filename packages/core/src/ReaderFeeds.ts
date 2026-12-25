import type { Article, Edition, PaperSource, Story } from "./Domain.ts";
import { fnv1a } from "./Text.ts";

/** The most feeds a reader adds to their Paper (docs/specs/017-add-your-own-sources.md, item 9). */
export const mostReaderFeeds = 20;
/** Stories from a reader's feed stay out of the paper once they are older than this (item 6). */
export const oldestFeedStoryMs = 72 * 60 * 60 * 1000;
/** A feed whose newest story is older than this has stopped (item 8). */
export const quietFeedMs = 90 * 24 * 60 * 60 * 1000;

/** A story from a feed the reader added: only what the feed gave, cleaned of markup, never reworded. */
export type FeedStory = Omit<Article, "id" | "sourceId" | "firstSeenAt" | "publishedAt"> & {
  /** Null when the feed gives no date, or one that can't be right. */
  publishedAt: number | null;
};

/**
 * Why a feed gave today's paper nothing: no answer in time or none that could be read, no stories in it, nothing at
 * its address any more, no story for three months, or a publisher who asked us to stop (items 7, 8 and 10).
 */
export const missingFeedKinds = ["noAnswer", "empty", "gone", "quiet", "declined"] as const;
export type MissingFeed = (typeof missingFeedKinds)[number];

/** When this phone first saw each story its feeds list, by article id under the source's id. */
export type SeenStories = Record<string, Record<string, number>>;

/** What the reader's own feeds bring to one Edition. */
export type PrintedFeeds = { articles: readonly Article[]; missing: Readonly<Record<string, MissingFeed>> };

/** The id a reader's feed has in their Paper, so the same address is always the same source. */
export function feedSourceId(url: string): string {
  return `feed:${url}`;
}

export function isReaderFeed(sourceId: string): boolean {
  return sourceId.startsWith("feed:");
}

/** Why a feed that answered has nothing for the paper; null when it does, or its stories have no dates. */
export function silenceOf(stories: readonly FeedStory[], now: number): Extract<MissingFeed, "empty" | "quiet"> | null {
  if (stories.length === 0) {
    return "empty";
  }
  return stories.every(({ publishedAt }) => publishedAt !== null && publishedAt < now - quietFeedMs) ? "quiet" : null;
}

/** Short and without slashes, because a Story's key stands in the address of its page in the app. */
function articleId(sourceId: string, url: string): string {
  const text = `${sourceId} ${url}`;
  return `own-${fnv1a(text, 0x811c9dc5).toString(16)}-${fnv1a(text, 0x050c5d1f).toString(16)}`;
}

/**
 * The stories of the reader's feeds as Articles for the Edition cut off at `cutoff`, and what the phone has seen
 * since. New means new to this phone, whatever a story's date says (item 6): it counts as first seen at the cutoff
 * of the first Edition its feed listed it for. A feed that isn't in `feeds` didn't answer, and stays as it was.
 */
export function feedArticles(
  feeds: ReadonlyMap<string, readonly FeedStory[]>,
  seenBefore: SeenStories,
  cutoff: number,
): { articles: Article[]; seen: SeenStories } {
  const seen: SeenStories = { ...seenBefore };
  const oldest = cutoff - oldestFeedStoryMs;
  const articles: Article[] = [];
  for (const [sourceId, stories] of feeds) {
    const before = seenBefore[sourceId] ?? {};
    // A story that left the feed is remembered while it is young enough to be printed if it comes back.
    const now = Object.fromEntries(Object.entries(before).filter(([, firstSeenAt]) => firstSeenAt >= oldest));
    stories.forEach((story, index) => {
      const id = articleId(sourceId, story.canonicalUrl);
      const firstSeenAt = before[id] ?? cutoff;
      now[id] = firstSeenAt;
      // Without a date it is as old as the phone knows. Feeds list the newest first, so each is a moment older.
      const publishedAt = story.publishedAt ?? firstSeenAt - index;
      if (publishedAt >= oldest) {
        articles.push({ ...story, id, sourceId, publishedAt, firstSeenAt });
      }
    });
    seen[sourceId] = now;
  }
  return { articles, seen };
}

/**
 * What still counts as seen: nothing of a feed the reader took out of the Paper, and nothing first listed for an
 * Edition later than their last one, because that Edition never reached them.
 */
export function seenByReader(
  seen: SeenStories,
  sources: readonly PaperSource[],
  lastEdition: Pick<Edition, "cutoff"> | null,
): SeenStories {
  const kept = new Set(sources.map((source) => source.sourceId));
  const last = lastEdition?.cutoff ?? Infinity;
  return Object.fromEntries(
    Object.entries(seen)
      .filter(([sourceId]) => kept.has(sourceId))
      .map(([sourceId, stories]) => [
        sourceId,
        Object.fromEntries(Object.entries(stories).filter(([, firstSeenAt]) => firstSeenAt <= last)),
      ]),
  );
}

/**
 * The Stories with the articles of the reader's feeds among them. An article joins a Story only when they share an
 * address (item 6): telling that two are about the same event works on English words.
 */
export function withFeedArticles(stories: readonly Story[], articles: readonly Article[]): Story[] {
  const joined = stories.map((story) => ({ ...story, articles: [...story.articles] }));
  const byAddress = new Map(joined.flatMap((story) => story.articles.map((entry) => [entry.canonicalUrl, story])));
  for (const article of articles) {
    const story = byAddress.get(article.canonicalUrl);
    if (story === undefined) {
      const own = { key: article.id, articles: [article] };
      joined.push(own);
      byAddress.set(article.canonicalUrl, own);
    } else {
      story.articles.push(article);
    }
  }
  return joined;
}
