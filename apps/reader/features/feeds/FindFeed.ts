import type { FeedStory } from "@slowpaper/core";

import type { FetchedDocument } from "./FetchDocument";
import { storiesOf } from "./FeedStories";
import { plainText } from "./FeedText";
import { attributesOf, markup } from "./Markup";
import { askableUrl, typedUrl } from "./PublicAddress";
import { oneAtATime, pauses } from "./Pauses";
import { NotAFeedError, readFeed } from "./ReadFeed";

/** A feed as the phone read it just now. */
export type Feed = {
  /** The address that was asked, and will be next time. Where it leads to may change from day to day. */
  url: string;
  /** Where that led to today. */
  readFrom: string;
  title: string | null;
  /** A language tag, such as "tr" or "pt-BR", as the feed claims; feeds get this wrong. */
  language: string | null;
  stories: FeedStory[];
};

export type FeedAnswer = { kind: "feed"; feed: Feed } | Exclude<FetchedDocument, { kind: "fetched" }>;

/** One of several feeds a site has, for the reader to pick from. */
export type FeedChoice = { url: string; title: string | null };

export type FoundFeed =
  | FeedAnswer
  | { kind: "several"; choices: FeedChoice[] }
  /** The site answered, but no feed was found. */
  | { kind: "none" };

type Page = Extract<FetchedDocument, { kind: "fetched" }>;

export type AskSite = (url: string) => Promise<FetchedDocument>;

/** Where sites often keep a feed that their page doesn't announce, the likeliest first. */
const commonPaths = ["/feed", "/rss", "/rss.xml", "/atom.xml"];
const feedTypes = new Set(["application/rss+xml", "application/atom+xml", "application/feed+json"]);
/** The part of an address that names a feed: /rss/, /feeds/ or a file such as politika.xml. */
const feedPath = /\/(?:rss|feeds?|atom)(?:\/|$)|\.(?:rss|atom|xml)$/i;
const commentsFeed = /\/comments\/feed\b/;
/** More than this is a list to search, not a choice. */
const mostChoices = 20;
/** How many different links of a page are looked at for one to a feed. */
const mostLinksRead = 1_000;
const languageTag = /^[a-z]{2,3}(?:-[a-z\d]{2,8}){0,4}$/i;
/** A longer name isn't one: it is cut, so that it can't fill a screen. */
const longestName = 100;

/** The name of a feed as the reader sees it; null when it has none. */
function nameIn(html: string): string | null {
  // Cut between letters, never through one that takes two places, such as an emoji.
  const name = [...plainText(html.slice(0, 10 * longestName))].slice(0, longestName).join("").trim();
  return name === "" ? null : name;
}

/** The feed in a document, or null when the document is something else, such as the site's front page. */
async function feedIn(address: string, { url, body }: Page, now: number): Promise<Feed | null> {
  try {
    const parsed = await readFeed(body);
    const language = (parsed.language ?? "").trim().replace(/_/g, "-");
    return {
      url: address,
      readFrom: url,
      title: nameIn(parsed.title ?? ""),
      language: languageTag.test(language) ? language : null,
      stories: await storiesOf(parsed, url, now),
    };
  } catch (error) {
    if (error instanceof NotAFeedError) {
      return null;
    }
    throw error;
  }
}

/** The feed at an address that held one before. */
export async function askFeed(url: string, ask: AskSite, now: number): Promise<FeedAnswer> {
  const document = await ask(url);
  if (document.kind !== "fetched") {
    return document;
  }
  const feed = await oneAtATime(() => feedIn(url, document, now));
  return feed === null ? { kind: "unusable", reason: "did not send a feed that can be read" } : { kind: "feed", feed };
}

type Attributes = ReturnType<typeof attributesOf>;

/**
 * The feeds that the tags of one kind on a page lead to, each once. `mayBeFeed` looks at the tag before its address
 * is read, which is slow, and `isFeed` at the address.
 */
async function feedsLinkedOn(
  page: Page,
  name: "a" | "link",
  mayBeFeed: (attributes: Attributes) => boolean,
  isFeed: (url: URL) => boolean,
): Promise<FeedChoice[]> {
  const read = new Set<string>();
  const choices = new Map<string, FeedChoice>();
  const pause = pauses();
  for (const part of markup(page.body)) {
    if (choices.size === mostChoices || read.size === mostLinksRead) {
      break;
    }
    if (pause.isDue()) {
      await pause.take();
    }
    if (part.kind !== "tag" || part.closing || part.name.toLowerCase() !== name) {
      continue;
    }
    const attributes = attributesOf(part.attributes);
    const { href, title = "" } = attributes;
    if (href === undefined || read.has(href) || !mayBeFeed(attributes)) {
      continue;
    }
    read.add(href);
    const url = askableUrl(href, page.url);
    if (url !== null && url !== page.url && !choices.has(url) && !commentsFeed.test(url) && isFeed(new URL(url))) {
      choices.set(url, { url, title: nameIn(title) });
    }
  }
  return [...choices.values()];
}

/** The feeds a page announces to browsers and reading apps. */
function announcedFeeds(page: Page): Promise<FeedChoice[]> {
  return feedsLinkedOn(
    page,
    "link",
    ({ rel = "", type = "" }) => /\balternate\b/i.test(rel) && feedTypes.has(type.toLowerCase()),
    () => true,
  );
}

/** The feeds a page only links to, as sites do that give each subject its own. */
function linkedFeeds(page: Page): Promise<FeedChoice[]> {
  const { hostname } = new URL(page.url);
  return feedsLinkedOn(
    page,
    "a",
    () => true,
    (url) => url.hostname === hostname && feedPath.test(url.pathname),
  );
}

/** The only choice, read, or all of them for the reader to pick from; null when there is nothing to choose. */
async function chosenFrom(choices: FeedChoice[], ask: AskSite, now: number): Promise<FoundFeed | null> {
  const [first, ...others] = choices;
  if (first === undefined) {
    return null;
  }
  if (others.length > 0) {
    return { kind: "several", choices };
  }
  const answer = await askFeed(first.url, ask, now);
  return answer.kind === "feed" ? answer : null;
}

/** What a page announces. Some announce another page, which lists the feeds. */
async function announcedFeed(page: Page, ask: AskSite, now: number): Promise<FoundFeed | null> {
  const announced = await announcedFeeds(page);
  const [only] = announced;
  if (only === undefined || announced.length > 1) {
    return chosenFrom(announced, ask, now);
  }
  const document = await ask(only.url);
  if (document.kind !== "fetched") {
    return null;
  }
  const feed = await feedIn(only.url, document, now);
  return feed === null ? chosenFrom(await linkedFeeds(document), ask, now) : { kind: "feed", feed };
}

async function feedAtCommonPath(site: string, ask: AskSite, now: number): Promise<FoundFeed | null> {
  const answers = await Promise.all(commonPaths.map((path) => askFeed(new URL(path, site).toString(), ask, now)));
  return answers.find((answer) => answer.kind === "feed") ?? null;
}

/**
 * The feed of a site the reader typed (docs/specs/017-add-your-own-sources.md, item 1): at that address, in what
 * the page announces, where sites often keep one, or in the page's links. The reader picks when there are several.
 */
export async function findFeed(typed: string, ask: AskSite, now: number): Promise<FoundFeed> {
  const address = typedUrl(typed);
  if (address === null) {
    return { kind: "refused", reason: "is not a web address on the open internet" };
  }
  const page = await ask(address);
  if (page.kind === "unreachable" || page.kind === "declined") {
    return page;
  }
  if (page.kind !== "fetched") {
    return (await feedAtCommonPath(address, ask, now)) ?? page;
  }
  const feed = await feedIn(address, page, now);
  if (feed !== null) {
    return { kind: "feed", feed };
  }
  return (
    (await announcedFeed(page, ask, now)) ??
    (await feedAtCommonPath(page.url, ask, now)) ??
    (await chosenFrom(await linkedFeeds(page), ask, now)) ?? { kind: "none" }
  );
}
