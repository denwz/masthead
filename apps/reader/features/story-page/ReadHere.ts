import { type Article, isDeclined, printedStory, siteOf, type TextBlock } from "@slowpaper/core";
import { Platform } from "react-native";

import { deviceHasNetwork } from "../app-shell/Network";
import { askCounter, askStoryPage } from "../feeds/AskSite";
import { endedAtDoor } from "../parked/PageTitle";
import { type PageStory, readPage } from "./ReadPage";
import { counterOn } from "./VisitCounter";

/**
 * The lock of docs/specs/024-read-it-here.md, item 7: whole stories come from their publishers' pages only in a build
 * that sets EXPO_PUBLIC_READ_HERE, and only a build for Deniz's own devices may. A browser can't fetch those pages.
 */
export function readsHere(): boolean {
  return process.env.EXPO_PUBLIC_READ_HERE === "1" && Platform.OS !== "web";
}

/** Publishers whose licence asks to name every author, so that a page without one opens on their site. */
const authorsNeeded = ["techpolicy.press"];

/** Whether the phone may ask for the page of this story when the reader opens it. */
export function mayReadPage(
  { canonicalUrl }: Pick<Article, "canonicalUrl">,
  noWholeStories: readonly string[],
): boolean {
  return readsHere() && !isDeclined(canonicalUrl, noWholeStories);
}

/**
 * What the reader sees of a story's page. `site` is where the page was in the end, and `counter` its publisher's visit
 * counter, to be asked for once.
 */
export type StoryHere =
  | (Extract<PageStory, { kind: "whole" }> & { site: string; counter: string | null })
  | Extract<PageStory, { kind: "elsewhere" }>;

/** The whole story from its publisher's page, or why it opens there. Nothing of it is saved. It doesn't throw. */
export async function readStoryPage(
  { canonicalUrl, standfirst }: Pick<Article, "canonicalUrl" | "standfirst">,
  noWholeStories: readonly string[],
  signal: AbortSignal,
): Promise<StoryHere> {
  try {
    if (!(await deviceHasNetwork())) {
      return { kind: "elsewhere", reason: "there is no network" };
    }
    const page = await askStoryPage(canonicalUrl, noWholeStories, signal);
    if (page.kind !== "fetched") {
      return { kind: "elsewhere", reason: `the page ${page.reason}` };
    }
    if (endedAtDoor(page.url, page.through ?? [])) {
      return { kind: "elsewhere", reason: "the site sent the phone to a question or a sign-in first" };
    }
    const story = await readPage(page.body, page.url, standfirst);
    if (story.kind === "elsewhere") {
      return story;
    }
    const counter = counterOn(page.body, page.url);
    if (counter.isAsked && counter.address === null) {
      return { kind: "elsewhere", reason: "its publisher counts visits, and the page names no counter" };
    }
    if (story.author === null && isDeclined(page.url, authorsNeeded)) {
      return { kind: "elsewhere", reason: "its licence asks for the authors, and the page names none" };
    }
    return { ...story, site: siteOf(page.url), counter: counter.address };
  } catch (cause) {
    return { kind: "elsewhere", reason: `the page could not be read: ${String(cause)}` };
  }
}

/**
 * A story from its page, below what the reader already sees of it. The standfirst goes only when the text begins with
 * it, so that nothing above the text moves.
 */
export function printedPage(
  article: Pick<Article, "title" | "standfirst">,
  blocks: TextBlock[],
): ReturnType<typeof printedStory> {
  const { standfirst } = printedStory(article, { blocks: blocks.slice(0, 2) });
  return { ...printedStory(article, { blocks }), standfirst };
}

/** Lets the publisher count the visit. A counter that doesn't answer changes nothing for the reader. It doesn't throw. */
export async function countVisit(counter: string): Promise<void> {
  const answer = await askCounter(counter);
  if (answer.kind !== "fetched") {
    console.info(`A publisher's visit counter ${answer.reason}`);
  }
}
