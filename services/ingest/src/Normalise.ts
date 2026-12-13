import { decodeHTML } from "entities";

import type { FeedImage, FeedItem } from "./ParseFeed.ts";

/** An article as we store it: only what the feed gave, cleaned of markup, never reworded or shortened. */
export type NormalisedArticle = {
  guid: string;
  canonicalUrl: string;
  title: string;
  standfirst: string | null;
  excerptTruncated: boolean;
  byline: string | null;
  imageUrl: string | null;
  imageWidth: number | null;
  publishedAt: Date;
  publishedAtEstimated: boolean;
  fullTextWords: number | null;
};

export type NormaliseContext = {
  feedUrl: string;
  seenAt: Date;
};

const trackingParameter = /^(utm_.+|fbclid|gclid|mc_.+)$/i;
const truncationMark = /(…|\.\.\.|\[…\]|\[\.\.\.\]|read more|continue reading)\W*$/i;
const emailOnly = /^\S+@\S+\.\S+$/;
const paragraphBreak = /<\/p>|<br\s*\/?>\s*<br\s*\/?>|\n\s*\n/i;

/** A description longer than this is the article itself, not an excerpt, so it is never stored as one. */
const longestExcerptWords = 120;
/** Feeds sometimes date items ahead of time; more than this in the future counts as a wrong date. */
const futureToleranceMs = 60 * 60 * 1000;

export function canonicalUrl(link: string, feedUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(link.trim(), feedUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  for (const name of [...url.searchParams.keys()]) {
    if (trackingParameter.test(name)) {
      url.searchParams.delete(name);
    }
  }
  url.hash = "";
  return url.toString();
}

export function cleanText(html: string): string {
  const withoutCode = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  const withoutTags = withoutCode.replace(/<[^>]*>/g, " ");
  return decodeHTML(withoutTags).replace(/\s+/g, " ").trim();
}

function wordCount(text: string): number {
  return text === "" ? 0 : text.split(" ").length;
}

function excerptFrom(summaryHtml: string | undefined): { standfirst: string | null; bodyWords: number | null } {
  if (summaryHtml === undefined) {
    return { standfirst: null, bodyWords: null };
  }
  const whole = cleanText(summaryHtml);
  const words = wordCount(whole);
  if (words <= longestExcerptWords) {
    return { standfirst: whole === "" ? null : whole, bodyWords: null };
  }
  const paragraphs = summaryHtml.split(paragraphBreak).map(cleanText);
  const first = paragraphs.find((paragraph) => paragraph !== "");
  const isOwnParagraph = first !== undefined && paragraphs.length > 1 && wordCount(first) <= longestExcerptWords;
  return { standfirst: isOwnParagraph ? first : null, bodyWords: words };
}

function publishedDate(published: string | undefined, seenAt: Date): { publishedAt: Date; estimated: boolean } {
  const parsed = published === undefined ? Number.NaN : Date.parse(published);
  if (Number.isNaN(parsed) || parsed > seenAt.getTime() + futureToleranceMs) {
    return { publishedAt: seenAt, estimated: true };
  }
  return { publishedAt: new Date(parsed), estimated: false };
}

function bylineFrom(authors: string[]): string | null {
  const names = [...new Set(authors.map(cleanText).filter((name) => name !== "" && !emailOnly.test(name)))];
  return names.length === 0 ? null : names.join(", ");
}

export function normaliseItem(item: FeedItem, { feedUrl, seenAt }: NormaliseContext): NormalisedArticle | null {
  const url = item.link === undefined ? null : canonicalUrl(item.link, feedUrl);
  const title = item.title === undefined ? "" : cleanText(item.title);
  if (url === null || title === "") {
    return null;
  }

  const { standfirst, bodyWords } = excerptFrom(item.summaryHtml);
  const contentWords = item.contentHtml === undefined ? null : wordCount(cleanText(item.contentHtml));
  const image = [
    ...item.images.map((candidate) => ({ ...candidate, base: feedUrl })),
    ...[...inlineImages(item.contentHtml), ...inlineImages(item.summaryHtml)].map((candidate) => ({
      ...candidate,
      base: url,
    })),
  ]
    .map((candidate) => ({ url: canonicalImageUrl(candidate.url, candidate.base), width: candidate.width ?? null }))
    .find((candidate) => candidate.url !== null);
  const { publishedAt, estimated } = publishedDate(item.published, seenAt);
  const guid = item.guid?.trim();

  return {
    guid: guid === undefined || guid === "" ? url : guid,
    canonicalUrl: url,
    title,
    standfirst,
    excerptTruncated: standfirst !== null && truncationMark.test(standfirst),
    byline: bylineFrom(item.authors),
    imageUrl: image?.url ?? null,
    imageWidth: image?.width ?? null,
    publishedAt,
    publishedAtEstimated: estimated,
    fullTextWords: contentWords ?? bodyWords,
  };
}

/** Below this declared width or height, an image in the HTML is a tracking pixel or an icon. */
const smallestInlineImagePx = 100;
const imageTag = /<img\b[^>]*>/gi;

function attribute(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  const value = match?.[1] ?? match?.[2] ?? match?.[3];
  return value === undefined ? undefined : decodeHTML(value);
}

function declaredSize(tag: string, name: string): number | undefined {
  const size = Number.parseInt(attribute(tag, name) ?? "", 10);
  return Number.isNaN(size) ? undefined : size;
}

/** Images in the feed's own HTML, in order, used when the feed has no media tags for the item. */
function inlineImages(html: string | undefined): FeedImage[] {
  if (html === undefined) {
    return [];
  }
  return [...html.matchAll(imageTag)].flatMap(([tag]) => {
    const src = attribute(tag, "src");
    const width = declaredSize(tag, "width");
    const height = declaredSize(tag, "height");
    if (
      src === undefined ||
      (width ?? Infinity) < smallestInlineImagePx ||
      (height ?? Infinity) < smallestInlineImagePx
    ) {
      return [];
    }
    return [width === undefined ? { url: src } : { url: src, width }];
  });
}

/** Image URLs keep their query, which often selects the size; only the fragment goes. */
function canonicalImageUrl(link: string, feedUrl: string): string | null {
  try {
    const url = new URL(link.trim(), feedUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}
