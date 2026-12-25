import { type Article, canonicalUrl, truncationMark } from "@slowpaper/core";

import { feedDate } from "./FeedDate";
import { inlineImages, paragraphs, plainText } from "./FeedText";
import { pauses } from "./Pauses";
import { fetchableUrl, isPublicPage } from "./PublicAddress";
import type { FeedImage, FeedItem, ParsedFeed } from "./ReadFeed";

/** A story from a feed the reader added: only what the feed gave, cleaned of markup, never reworded. */
export type FeedStory = Pick<
  Article,
  "canonicalUrl" | "title" | "standfirst" | "excerptTruncated" | "byline" | "imageUrl" | "imageWidth"
> & {
  /** Null when the feed gives no date, or one that can't be right. */
  publishedAt: number | null;
};

/** The most stories taken from one feed: its newest. */
export const mostFeedStories = 100;
/**
 * More than this is the story itself, not a summary of it. Counted in letters too, because Japanese and Thai
 * have no spaces to count words by.
 */
const longestSummary = { words: 120, letters: 1_000 };
/** How far a story's own HTML is read: a summary, a first paragraph and a picture stand near its beginning. */
const longestHtml = 50_000;
/** Pictures that can't be shown are passed over, but not without end. */
const mostPicturesTried = 10;
/** More names than this are not a byline. */
const mostAuthors = 20;
/** No headline is this long; what claims to be one would fill the screen. */
const longestHeadline = 500;
/** Nor are the names of those who wrote it. */
const longestByline = 200;
/** Feeds sometimes date stories ahead of time; more than this in the future counts as a wrong date. */
const futureToleranceMs = 60 * 60 * 1000;
const emailOnly = /^\S+@\S+\.\S+$/;

function startOf(html: string): string {
  return html.slice(0, longestHtml);
}

function isSummary(text: string): boolean {
  return text.length <= longestSummary.letters && text.split(" ").length <= longestSummary.words;
}

/** The feed's summary, or the first paragraph when the feed holds the whole story. */
function standfirstOf({ summaryHtml, contentHtml }: FeedItem): string | null {
  const found = paragraphs(startOf(summaryHtml ?? contentHtml ?? ""));
  const whole = found.join(" ");
  const standfirst = isSummary(whole) ? whole : (found[0] ?? "");
  return standfirst !== "" && isSummary(standfirst) ? standfirst : null;
}

/** The pictures of a story, those that the feed names before those in its HTML. */
function* picturesIn(item: FeedItem, feedUrl: string, pageUrl: string): Generator<FeedImage & { base: string }> {
  for (const image of item.images) {
    yield { ...image, base: feedUrl };
  }
  for (const html of [item.contentHtml, item.summaryHtml]) {
    for (const image of inlineImages(startOf(html ?? ""))) {
      yield { ...image, base: pageUrl };
    }
  }
}

function pictureOf(item: FeedItem, feedUrl: string, pageUrl: string): { url: string; width: number | null } | null {
  let tried = 0;
  for (const { url: address, width, base } of picturesIn(item, feedUrl, pageUrl)) {
    const url = fetchableUrl(address, base);
    if (url !== null) {
      return { url, width: width ?? null };
    }
    tried += 1;
    if (tried === mostPicturesTried) {
      break;
    }
  }
  return null;
}

function publishedAt(published: string | undefined, now: number): number | null {
  const time = feedDate(published ?? "");
  return time === null || time > now + futureToleranceMs ? null : time;
}

function bylineOf(authors: string[]): string | null {
  const names = authors
    .slice(0, mostAuthors)
    .map((author) => plainText(startOf(author)))
    .filter((name) => name !== "" && name.length <= longestByline && !emailOnly.test(name));
  const byline = [...new Set(names)].join(", ");
  return byline === "" || byline.length > longestByline ? null : byline;
}

function storyOf(item: FeedItem, feedUrl: string, now: number): FeedStory | null {
  const url = item.link === undefined ? null : canonicalUrl(item.link, feedUrl);
  const title = plainText(startOf(item.title ?? ""));
  if (url === null || !isPublicPage(url) || title === "" || title.length > longestHeadline) {
    return null;
  }
  const standfirst = standfirstOf(item);
  const picture = pictureOf(item, feedUrl, url);
  return {
    canonicalUrl: url,
    title,
    standfirst,
    excerptTruncated: standfirst !== null && truncationMark.test(standfirst),
    byline: bylineOf(item.authors),
    imageUrl: picture?.url ?? null,
    imageWidth: picture?.width ?? null,
    publishedAt: publishedAt(item.published, now),
  };
}

/**
 * The feed's newest stories, newest first; those without a date keep the feed's order, before the others,
 * because feeds put what is new at the top. A story without a headline or a public page is left out.
 */
export async function storiesOf({ items }: ParsedFeed, feedUrl: string, now: number): Promise<FeedStory[]> {
  const newest = items
    .map((item) => ({ item, at: publishedAt(item.published, now) ?? Infinity }))
    .sort((a, b) => (a.at === b.at ? 0 : b.at - a.at))
    .slice(0, mostFeedStories);
  const stories = new Map<string, FeedStory>();
  const pause = pauses();
  for (const { item } of newest) {
    if (pause.isDue()) {
      await pause.take();
    }
    const story = storyOf(item, feedUrl, now);
    if (story !== null && !stories.has(story.canonicalUrl)) {
      stories.set(story.canonicalUrl, story);
    }
  }
  return [...stories.values()];
}
