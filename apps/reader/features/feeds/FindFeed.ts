import type { FeedStory } from "@slowpaper/core";

import type { FetchedDocument } from "./FetchDocument";
import { storiesOf } from "./FeedStories";
import { plainText } from "./FeedText";
import { attributesOf, markup } from "./Markup";
import { askableUrl, typedUrl } from "./PublicAddress";
import { NotAFeedError, readFeed } from "./ReadFeed";

/** A feed as the phone read it just now. */
export type Feed = {
  /** The address that was asked, and will be next time. Where it leads to may change from day to day. */
  url: string;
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
const languageTag = /^[a-z]{2,3}(?:-[a-z\d]{2,8})*$/i;

/** The feed in a document, or null when the document is something else, such as the site's front page. */
function feedIn(address: string, { url, body }: Page, now: number): Feed | null {
  try {
    const parsed = readFeed(body);
    const title = plainText(parsed.title ?? "");
    const language = (parsed.language ?? "").trim().replace(/_/g, "-");
    return {
      url: address,
      title: title === "" ? null : title,
      language: languageTag.test(language) ? language : null,
      stories: storiesOf(parsed, url, now),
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
  const feed = feedIn(url, document, now);
  return feed === null ? { kind: "unusable", reason: "did not send a feed that can be read" } : { kind: "feed", feed };
}

/** The tags of one kind on a page that lead somewhere the phone may ask. */
function linksOn(page: Page, name: "a" | "link"): { url: string; attributes: ReturnType<typeof attributesOf> }[] {
  return [...markup(page.body)].flatMap((part) => {
    if (part.kind !== "tag" || part.closing || part.name.toLowerCase() !== name) {
      return [];
    }
    const attributes = attributesOf(part.attributes);
    const url = attributes.href === undefined ? null : askableUrl(attributes.href, page.url);
    return url === null || url === page.url || commentsFeed.test(url) ? [] : [{ url, attributes }];
  });
}

function withoutRepeats(choices: FeedChoice[]): FeedChoice[] {
  return choices.filter((choice, index) => choices.findIndex(({ url }) => url === choice.url) === index);
}

/** The feeds a page announces to browsers and reading apps. */
function announcedFeeds(page: Page): FeedChoice[] {
  return withoutRepeats(
    linksOn(page, "link")
      .filter(
        ({ attributes: { rel = "", type = "" } }) => /\balternate\b/i.test(rel) && feedTypes.has(type.toLowerCase()),
      )
      .map(({ url, attributes: { title = "" } }) => ({ url, title: title.trim() === "" ? null : title.trim() })),
  );
}

/** The feeds a page only links to, as sites do that give each subject its own. */
function linkedFeeds(page: Page): FeedChoice[] {
  const { hostname } = new URL(page.url);
  const linked = linksOn(page, "a").filter(({ url }) => {
    const link = new URL(url);
    return link.hostname === hostname && feedPath.test(link.pathname);
  });
  return withoutRepeats(linked.map(({ url }) => ({ url, title: null }))).slice(0, mostChoices);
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
  const announced = announcedFeeds(page);
  const [only] = announced;
  if (only === undefined || announced.length > 1) {
    return chosenFrom(announced, ask, now);
  }
  const document = await ask(only.url);
  if (document.kind !== "fetched") {
    return null;
  }
  const feed = feedIn(only.url, document, now);
  return feed === null ? chosenFrom(linkedFeeds(document), ask, now) : { kind: "feed", feed };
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
  const feed = feedIn(address, page, now);
  if (feed !== null) {
    return { kind: "feed", feed };
  }
  return (
    (await announcedFeed(page, ask, now)) ??
    (await feedAtCommonPath(page.url, ask, now)) ??
    (await chosenFrom(linkedFeeds(page), ask, now)) ?? { kind: "none" }
  );
}
