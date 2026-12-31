import { type ParkedLink, siteOf, titleLink } from "@slowpaper/core";

import { deviceHasNetwork, type NetworkCheck } from "../app-shell/Network";
import { sitesThatDeclined } from "../edit/Catalogue";
import { askPageStart } from "../feeds/AskSite";
import { plainText } from "../feeds/FeedText";
import { attributesOf, markup } from "../feeds/Markup";
import { oneAtATime, pauses } from "../feeds/Pauses";
import type { ParkedStore } from "./ParkedStore";

/** Null for no words, or words in letters the phone didn't know: the address says more than those. */
function readable(title: string): string | null {
  return title.trim() === "" || title.includes("\uFFFD") ? null : title;
}

export type PageWords = { title: string | null; summary: string | null };

/**
 * What a web page says of itself: its title, by preference the one it gives to be shared, which leaves out the
 * site's name, and its one-line summary. Only the page's head is looked at.
 */
export async function wordsIn(html: string): Promise<PageWords> {
  const pause = pauses();
  const given = new Map<string, string>();
  let tab: string | null = null;
  let isInTitle = false;
  for (const part of markup(html)) {
    if (pause.isDue()) {
      await pause.take();
    }
    if (part.kind === "text") {
      if (isInTitle && tab === null) {
        tab = plainText(part.value);
      }
      continue;
    }
    const name = part.name.toLowerCase();
    isInTitle = name === "title" && !part.closing;
    if (name === "body" || (name === "head" && part.closing)) {
      break;
    }
    if (name === "meta") {
      const { property, name: called, content = "" } = attributesOf(part.attributes);
      const about = (property ?? called ?? "").toLowerCase();
      if (!given.has(about) && readable(content) !== null) {
        given.set(about, content);
      }
    }
  }
  return {
    title: given.get("og:title") ?? readable(tab ?? ""),
    summary: given.get("og:description") ?? given.get("description") ?? null,
  };
}

/** Whether an address carries another one of this site, as a page does that sends its visitor back afterwards. */
function names(address: string, site: string): boolean {
  let query = new URL(address).search;
  // An address inside an address is written in code, once for each time it was put into another.
  for (let depth = 0; depth < 3; depth += 1) {
    try {
      query = decodeURIComponent(query);
    } catch {
      break;
    }
  }
  return query.includes(`://${site}`);
}

/**
 * Whether the phone ended at a door instead of at the page: a site that sent it on to a question about cookies or a
 * sign-in elsewhere, with the way back in the address. That door's title says nothing about the page.
 */
export function endedAtDoor(url: string, through: readonly string[]): boolean {
  const end = new URL(url).hostname;
  const addresses = [...through, url];
  return through.some((address, index) => {
    const site = new URL(address).hostname;
    return site !== end && addresses.slice(index + 1).some((later) => names(later, site));
  });
}

export type TitleDependencies = {
  ask: typeof askPageStart;
  hasNetwork: NetworkCheck;
  declinedSites: () => Promise<readonly string[]>;
  log: (message: string, cause?: unknown) => void;
};

const fromPhone: TitleDependencies = {
  ask: askPageStart,
  hasNetwork: deviceHasNetwork,
  declinedSites: sitesThatDeclined,
  log: (message, cause) => console.error(message, cause),
};

async function readAll(store: ParkedStore, { ask, hasNetwork, declinedSites }: TitleDependencies): Promise<void> {
  const next = (): ParkedLink | undefined => store.current().links.find((link) => link.needsTitle);
  if (next() === undefined || !(await hasNetwork())) {
    return;
  }
  const declined = await declinedSites();
  for (let link = next(); link !== undefined; link = next()) {
    const { url } = link;
    // Saved before the page is asked: whatever comes of it, also when the app stops here, it is never opened again.
    await store.change((parked) => titleLink(parked, url, null));
    const page = await ask(url, declined);
    if (page.kind === "fetched" && !endedAtDoor(page.url, page.through ?? [])) {
      const words = await oneAtATime(() => wordsIn(page.body));
      await store.change((parked) => titleLink(parked, url, { ...words, site: siteOf(page.url) }));
    }
  }
}

let reading: Promise<void> | null = null;

/** Opens each parked page that came without a title once, one after the other, and reads its title and summary. It doesn't throw. */
export function readTitles(store: ParkedStore, dependencies: TitleDependencies = fromPhone): Promise<void> {
  reading ??= readAll(store, dependencies)
    .catch((cause: unknown) => dependencies.log("Reading the titles of parked pages failed", cause))
    .finally(() => {
      reading = null;
    });
  return reading;
}
