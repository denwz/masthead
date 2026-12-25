import { type FullText, truncationMark } from "@slowpaper/core";
import { decodeHTML } from "entities";

import { readsAsSentences, withoutFilingLines } from "./ArchiveRecord.ts";
import type { FullTextTerms } from "./Catalogue.ts";
import { stopsShort, wholeText } from "./FullText.ts";
import { namesOtherTerms } from "./OtherTerms.ts";
import type { FeedImage, FeedItem } from "./ParseFeed.ts";
import { withoutNul } from "./Text.ts";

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
  /** The whole story, when the source's licence allows it and all of it can be shown (spec 014). */
  fullText: FullText | null;
};

export type NormaliseContext = {
  feedUrl: string;
  seenAt: Date;
  /** Only for a source whose licence and feed allow the whole text. */
  terms?: FullTextTerms | undefined;
  /** For a source whose items are an archive's records. */
  archiveRecords?: boolean | undefined;
  /** For a source whose pictures we may not show: the article is stored as if the feed gave none. */
  withoutPictures?: boolean | undefined;
};

const trackingParameter = /^(utm_.+|fbclid|gclid|mc_.+)$/i;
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

/** Elements that format words without parting them, as a browser shows them. */
const inlineElements = new Set(
  (
    "a abbr acronym b bdi bdo big cite code data del dfn em font i ins kbd label mark nobr q s samp small span " +
    "strike strong sub sup time tt u var wbr"
  ).split(" "),
);
/** A tag, by its name, or a comment. A "<" before anything else, as in "a < b", is the publisher's own sign. */
const markup = /<(?:\/?([a-z][a-z0-9-]*)|[!?/])[^>]*>/gi;

export function cleanText(html: string): string {
  const withoutCode = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  const withoutTags = withoutCode.replace(markup, (_tag, name: string | undefined) =>
    name === undefined || inlineElements.has(name.toLowerCase()) ? "" : " ",
  );
  return withoutNul(decodeHTML(withoutTags)).replace(/\s+/g, " ").trim();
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

const heading = /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/i;

/** What a record says itself, without where it is filed, or its title once more. */
function recordWords(summaryHtml: string, title: string): string {
  return withoutFilingLines(summaryHtml).replace(heading, (whole, _level, words: string) =>
    cleanText(words) === title ? " " : whole,
  );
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

export function normaliseItem(
  item: FeedItem,
  { feedUrl, seenAt, terms, archiveRecords = false, withoutPictures = false }: NormaliseContext,
): NormalisedArticle | null {
  const url = item.link === undefined ? null : canonicalUrl(item.link, feedUrl);
  const title = item.title === undefined ? "" : cleanText(item.title);
  if (url === null || title === "") {
    return null;
  }

  const { summaryHtml } = item;
  if (archiveRecords && summaryHtml !== undefined && !readsAsSentences(wholeText(summaryHtml, url) ?? [])) {
    return null;
  }
  const { standfirst, bodyWords } = excerptFrom(
    archiveRecords && summaryHtml !== undefined ? recordWords(summaryHtml, title) : summaryHtml,
  );
  const contentWords = item.contentHtml === undefined ? null : wordCount(cleanText(item.contentHtml));
  const pictures = [
    ...item.images.map((candidate) => ({ ...candidate, base: feedUrl })),
    ...[...inlineImages(item.contentHtml), ...inlineImages(summaryHtml)].map((candidate) => ({
      ...candidate,
      base: url,
    })),
  ].map((candidate) => ({ url: canonicalImageUrl(candidate.url, candidate.base), width: storedWidth(candidate) }));
  const image = withoutPictures ? undefined : pictures.find((candidate) => candidate.url !== null);
  const { publishedAt, estimated } = publishedDate(item.published, seenAt);
  const guid = item.guid === undefined ? undefined : withoutNul(item.guid).trim();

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
    fullText: terms === undefined ? null : fullTextFrom(item, url, image?.url ?? null, terms),
  };
}

/** One picture in several sizes: WordPress puts the size in the file's name, others in the query. */
function pictureName(url: string): string {
  return url.replace(/[?#].*$/, "").replace(/-\d+x\d+(?=\.\w+$)/, "");
}

function fullTextFrom(
  item: FeedItem,
  pageUrl: string,
  leadImageUrl: string | null,
  { licence, textIn, notBy }: FullTextTerms,
): FullText | null {
  const storyHtml = textIn === "content" ? item.contentHtml : item.summaryHtml;
  const blocks = storyHtml === undefined ? null : wholeText(storyHtml, pageUrl);
  if (
    blocks === null ||
    stopsShort(blocks) ||
    namesOtherTerms(blocks, licence) ||
    item.authors.some((author) => notBy?.test(author))
  ) {
    return null;
  }
  const lead = leadImageUrl === null ? null : pictureName(leadImageUrl);
  const picturesLeftOut = inlineImages(storyHtml).some(({ url }) => {
    const picture = canonicalImageUrl(url, pageUrl);
    return picture === null || pictureName(picture) !== lead;
  });
  return { blocks, picturesLeftOut, licence };
}

/** The largest number Postgres keeps in an integer column. */
const largestInteger = 2 ** 31 - 1;

/** A declared width in whole pixels; null when it is missing or cannot be one. */
function storedWidth({ width }: FeedImage): number | null {
  const pixels = Math.round(width ?? Number.NaN);
  return pixels > 0 && pixels <= largestInteger ? pixels : null;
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

/**
 * Image URLs keep their query, which often selects the size; only the fragment goes. A picture without https
 * is passed over, because iOS does not load it.
 */
function canonicalImageUrl(link: string, feedUrl: string): string | null {
  try {
    const url = new URL(link.trim(), feedUrl);
    if (url.protocol !== "https:") {
      return null;
    }
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}
