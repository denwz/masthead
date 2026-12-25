import { type Article, canonicalUrl, truncationMark } from "@slowpaper/core";

import { inlineImages, paragraphs, plainText } from "./FeedText";
import { fetchableUrl, isPublicPage } from "./PublicAddress";
import type { FeedItem, ParsedFeed } from "./ReadFeed";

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
/** No headline is this long; what claims to be one would fill the screen. */
const longestHeadline = 500;
/** Nor are the names of those who wrote it. */
const longestByline = 200;
/** Feeds sometimes date stories ahead of time; more than this in the future counts as a wrong date. */
const futureToleranceMs = 60 * 60 * 1000;
const emailOnly = /^\S+@\S+\.\S+$/;

function isSummary(text: string): boolean {
  return text.length <= longestSummary.letters && text.split(" ").length <= longestSummary.words;
}

/** The feed's summary, or the first paragraph when the feed holds the whole story. */
function standfirstOf({ summaryHtml, contentHtml }: FeedItem): string | null {
  const found = paragraphs(summaryHtml ?? contentHtml ?? "");
  const whole = found.join(" ");
  const standfirst = isSummary(whole) ? whole : (found[0] ?? "");
  return standfirst !== "" && isSummary(standfirst) ? standfirst : null;
}

function pictureOf(item: FeedItem, feedUrl: string, pageUrl: string): { url: string; width: number | null } | null {
  const inline = [item.contentHtml, item.summaryHtml].flatMap((html) => (html === undefined ? [] : inlineImages(html)));
  const pictures = [
    ...item.images.map((image) => ({ ...image, base: feedUrl })),
    ...inline.map((image) => ({ ...image, base: pageUrl })),
  ];
  for (const { url: address, width, base } of pictures) {
    const url = fetchableUrl(address, base);
    if (url !== null) {
      return { url, width: width ?? null };
    }
  }
  return null;
}

function publishedAt(published: string | undefined, now: number): number | null {
  const time = Date.parse(published ?? "");
  return Number.isNaN(time) || time > now + futureToleranceMs ? null : time;
}

function bylineOf(authors: string[]): string | null {
  const names = authors
    .map(plainText)
    .filter((name) => name !== "" && name.length <= longestByline && !emailOnly.test(name));
  const byline = [...new Set(names)].join(", ");
  return byline === "" || byline.length > longestByline ? null : byline;
}

function storyOf(item: FeedItem, feedUrl: string, now: number): FeedStory | null {
  const url = item.link === undefined ? null : canonicalUrl(item.link, feedUrl);
  const title = plainText(item.title ?? "");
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
export function storiesOf({ items }: ParsedFeed, feedUrl: string, now: number): FeedStory[] {
  const newest = items
    .map((item) => ({ item, at: publishedAt(item.published, now) ?? Infinity }))
    .sort((a, b) => (a.at === b.at ? 0 : b.at - a.at))
    .slice(0, mostFeedStories);
  const stories = new Map<string, FeedStory>();
  for (const { item } of newest) {
    const story = storyOf(item, feedUrl, now);
    if (story !== null && !stories.has(story.canonicalUrl)) {
      stories.set(story.canonicalUrl, story);
    }
  }
  return [...stories.values()];
}
