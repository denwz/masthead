import {
  type FeedStory,
  isDeclined,
  type MissingFeed,
  type Paper,
  type PaperSource,
  silenceOf,
  type StoryPool,
} from "@slowpaper/core";

import type { FetchedDocument } from "./FetchDocument";
import { askFeed, type FeedAnswer } from "./FindFeed";

/**
 * How long a paper waits for the reader's feeds (docs/specs/017-add-your-own-sources.md, item 7): so much longer
 * than for the story pool, and so long in all.
 */
export type FeedPatience = { afterPoolMs: number; inAllMs: number };

/** With the reader looking on: five seconds in all, as for a paper without feeds (tenet 4). */
export const openingPatience: FeedPatience = { afterPoolMs: 2_000, inAllMs: 5_000 };
/** In the background, where nobody waits. */
export const backgroundPatience: FeedPatience = { afterPoolMs: 15_000, inAllMs: 15_000 };

export type AskSiteForPaper = (
  url: string,
  options: { timeoutMs: number; declinedSites: readonly string[]; signal: AbortSignal },
) => Promise<FetchedDocument>;

/** What the reader's feeds brought to today's paper, by source id. */
export type FeedsBrought = { stories: Map<string, FeedStory[]>; missing: Record<string, MissingFeed> };

/** What today's pool says about sites: which asked us to stop, and which print without pictures. */
type SitesToday = Pick<StoryPool, "declinedSites" | "sitesWithoutPictures">;

export type AskedFeeds = {
  /** Once the pool is here: what the feeds brought, when all have answered or the paper waits no longer. */
  brought: (pool: SitesToday) => Promise<FeedsBrought>;
  /** There is nothing to print: the feeds needn't answer. */
  cancel: () => void;
};

export type AskFeedsDependencies = {
  ask: AskSiteForPaper;
  patience: FeedPatience;
  /** The sites known to have asked us to stop, before today's pool brings its list. */
  declinedSites: readonly string[];
  now: number;
  clock: () => number;
  note: (message: string) => void;
};

function missingOf(answer: FeedAnswer, now: number): MissingFeed | null {
  switch (answer.kind) {
    case "feed":
      return silenceOf(answer.feed.stories, now);
    case "gone":
    case "declined":
      return answer.kind;
    case "refused":
    case "unusable":
    case "unreachable":
      return "noAnswer";
  }
}

function withoutPicture(story: FeedStory): FeedStory {
  return { ...story, imageUrl: null, imageWidth: null };
}

/** The sources of a Paper whose feeds the phone asks: those the reader added and hasn't left out. */
export function sourcesToAsk(paper: Paper): PaperSource[] {
  const muted = new Set(paper.rules.flatMap((rule) => (rule.kind === "mute_source" ? [rule.sourceId] : [])));
  return paper.sources.filter((source) => source.feed !== undefined && !muted.has(source.sourceId));
}

/**
 * Asks the feeds the reader added, all at once and straight from the phone. One that is slow or broken only leaves
 * its own stories out of today's paper.
 */
export function askFeeds(
  sources: readonly PaperSource[],
  { ask, patience, declinedSites, now, clock, note }: AskFeedsDependencies,
): AskedFeeds {
  const startedAt = clock();
  const controller = new AbortController();
  const options = { timeoutMs: patience.inAllMs, declinedSites, signal: controller.signal };
  const feeds = sources.flatMap(({ sourceId, feed }) => (feed === undefined ? [] : [{ sourceId, feed }]));
  const answers = new Map<string, FeedAnswer>();
  const allAnswered = Promise.all(
    feeds.map(async ({ sourceId, feed }) => {
      const answer = await askFeed(feed.url, (url) => ask(url, options), now).catch(
        // Whatever a feed holds, the paper is printed without it.
        (error: unknown): FeedAnswer => ({ kind: "unusable", reason: `could not be read: ${String(error)}` }),
      );
      answers.set(sourceId, answer);
    }),
  );
  return {
    brought: async (today) => {
      const waitMs = Math.max(0, Math.min(patience.afterPoolMs, patience.inAllMs - (clock() - startedAt)));
      let timer: ReturnType<typeof setTimeout> | undefined;
      const waitedLongEnough = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, waitMs);
      });
      try {
        await Promise.race([allAnswered, waitedLongEnough]);
      } finally {
        clearTimeout(timer);
        controller.abort();
      }
      const stories = new Map<string, FeedStory[]>();
      const missing: Record<string, MissingFeed> = {};
      for (const { sourceId, feed } of feeds) {
        const answered = answers.get(sourceId) ?? {
          kind: "unreachable",
          reason: "did not answer before the paper was printed",
        };
        const readFrom = answered.kind === "feed" ? answered.feed.readFrom : feed.url;
        const isOn = (sites: readonly string[]): boolean => [feed.url, readFrom].some((url) => isDeclined(url, sites));
        const answer: FeedAnswer = isOn(today.declinedSites)
          ? { kind: "declined", reason: "belongs to a publisher who asked us to stop" }
          : answered;
        const why = missingOf(answer, now);
        if (answer.kind === "feed") {
          const given = answer.feed.stories;
          stories.set(sourceId, isOn(today.sitesWithoutPictures) ? given.map(withoutPicture) : given);
        } else {
          note(`${feed.name} is not in today's paper: its feed ${answer.reason}`);
        }
        if (why !== null) {
          missing[sourceId] = why;
        }
      }
      return { stories, missing };
    },
    cancel: () => controller.abort(),
  };
}
