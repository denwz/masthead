import {
  isDeclined,
  type Licence,
  type StoryElement,
  type StoryNode,
  stopsShort,
  type TextBlock,
  wholeStory,
} from "@slowpaper/core";
import JSDOMParser from "@mozilla/readability/JSDOMParser.js";
import Readability from "@mozilla/readability/Readability.js";

import { authorIn, besideOf, storyOnly, textOf, wordsIn } from "./BesideStory";
import { areDoor } from "./Door";
import { hasNextPage, namesNextPage } from "./MorePages";
import { holdsPicture, lettersOf, missingFrom, type NodeKind, outlineOf } from "./Outline";
import { isPublisher, pageData } from "./PageData";
import { licenceOn } from "./PageLicence";
import { asksClass, pageInsideClass, type TidyPage, tidyPage } from "./TidyPage";

/** A part of a page, in Readability's own small page model. */
export type PageNode = {
  nodeType: number;
  localName?: string;
  textContent: string;
  attributes?: readonly { name: string; value: string }[];
  childNodes: readonly PageNode[];
  remove(): void;
};

export type PageStory =
  | {
      kind: "whole";
      blocks: TextBlock[];
      author: string | null;
      licence: Licence | null;
      picturesLeftOut: boolean;
    }
  /** The story opens at its publisher; the reason is for the log of a build that keeps one. */
  | { kind: "elsewhere"; reason: string };

/** What a page tells search engines and apps when its story isn't free (docs/specs/024-read-it-here.md, item 3). */
const freeInData = /"isAccessibleForFree"\s*:\s*"?(?:https?:\/\/schema\.org\/)?false\b/i;
const falseWord = /^(?:https?:\/\/schema\.org\/)?false$/i;
const paidTier = /^(?:locked|metered)$/i;

const elementNode = 1;
const textNode = 3;
/** Below this part of the page's own copy of the story, some of it is missing. */
const leastOfOwnCopy = 0.85;
/** A page with fewer words than this and no copy of its own to compare with may be a notice instead of the story. */
const fewestWords = 80;

class PageInside extends Error {}

function attributesOf(node: PageNode): Partial<Record<string, string>> {
  return Object.fromEntries((node.attributes ?? []).map(({ name, value }) => [name, value]));
}

const hiddenStyle = /\bdisplay\s*:\s*none\b/i;
/** What a script fills with a live blog, a chart or a post. Until then it is an empty box. An `<i>` is an icon. */
const scriptBox =
  /(?:^|[\s_-])(?:live-?(?:blog|updates)|flourish|datawrapper|infogram|chart|graphic|embed|poll|quiz|map|twitter|tweet|instagram|tiktok)/i;

function saysNotFree(html: string, notes: TidyPage["notes"]): boolean {
  return (
    freeInData.test(html) ||
    notes.some(({ content = "", ...note }) => {
      const about = note.itemprop ?? note.property ?? note.name ?? "";
      return (
        (/^isAccessibleForFree$/i.test(about) && falseWord.test(content.trim())) ||
        (/^article:content_tier$/i.test(about) && paidTier.test(content.trim()))
      );
    })
  );
}

function isEmpty(node: PageNode): boolean {
  if (node.nodeType !== elementNode) {
    return node.textContent.trim() === "";
  }
  return node.localName !== "img" && node.childNodes.every(isEmpty);
}

function kindOf(node: PageNode): NodeKind | null {
  if (node.nodeType === textNode) {
    return "text";
  }
  if (node.nodeType !== elementNode) {
    return null;
  }
  const { class: classes = "", id = "", hidden, style = "" } = attributesOf(node);
  if (hidden !== undefined || hiddenStyle.test(style)) {
    return "hidden";
  }
  if (classes === asksClass) {
    return "beside";
  }
  if (
    node.localName === "table" ||
    classes.includes(pageInsideClass) ||
    (node.localName !== "i" && scriptBox.test(`${classes} ${id}`) && isEmpty(node))
  ) {
    return "unprintable";
  }
  return node.localName === "img" ? "picture" : (besideOf(node, classes) ?? "element");
}

/** Takes captions and what else stands beside a story off the page, before Readability changes elements and classes. */
function takeOffBeside(nodes: readonly PageNode[]): void {
  for (const node of nodes.filter(({ nodeType }) => nodeType === elementNode)) {
    const { class: classes = "" } = attributesOf(node);
    if (classes === asksClass || besideOf(node, classes) !== null) {
      node.remove();
    } else {
      takeOffBeside(node.childNodes);
    }
  }
}

function holdsMainOfArticle(node: PageNode, isInArticle: boolean): boolean {
  return (
    (isInArticle && node.localName === "main") ||
    node.childNodes.some((child) => holdsMainOfArticle(child, isInArticle || node.localName === "article"))
  );
}

/**
 * Sites checked by hand, where a `<main>` inside the article holds all of a story's text and the requests for
 * donations around it read like more of the story. On any other site, a part of the story can stand outside it.
 */
const textInMain = ["dutchnews.nl"];

/** Takes off what stands around that `<main>`, before Readability takes it for more of the story. */
function takeOffAroundMain(nodes: readonly PageNode[], isInArticle = false): void {
  const around = nodes.filter((node) => holdsMainOfArticle(node, isInArticle));
  if (around.length === 0) {
    return;
  }
  for (const node of nodes.filter((one) => !around.includes(one) && one.textContent.trim() !== "")) {
    node.remove();
  }
  for (const node of around.filter(({ localName }) => !isInArticle || localName !== "main")) {
    takeOffAroundMain(node.childNodes, isInArticle || node.localName === "article");
  }
}

/** The story Readability found, as the paper reads one. */
function storyNodes(children: readonly PageNode[]): StoryNode[] {
  return children.flatMap((child): StoryNode[] => {
    if (child.nodeType === textNode) {
      return [child.textContent];
    }
    if (child.nodeType !== elementNode) {
      return [];
    }
    const attributes = attributesOf(child);
    if (attributes.class?.includes(pageInsideClass)) {
      throw new PageInside(child.textContent);
    }
    return [{ tag: child.localName ?? "", attributes, children: storyNodes(child.childNodes) } satisfies StoryElement];
  });
}

/**
 * The whole story on a publisher's page, found by Mozilla's Readability, or why it opens at its publisher instead
 * (spec 024). The page is read as text: nothing on it runs, and nothing it names is asked for.
 */
export async function readPage(html: string, url: string, excerpt: string | null): Promise<PageStory> {
  const tidy = await tidyPage(html);
  if (tidy === null) {
    return { kind: "elsewhere", reason: "the page is too large to read" };
  }
  if (saysNotFree(html, tidy.notes)) {
    return { kind: "elsewhere", reason: "the page says that it isn't free" };
  }
  const nextInHead = tidy.notes.filter(({ rel }) => rel?.toLowerCase() === "next").map(({ href = "" }) => href);
  if (hasNextPage([...nextInHead, ...tidy.links], url)) {
    return { kind: "elsewhere", reason: "the story has more pages" };
  }
  const page = new JSDOMParser().parse(tidy.html, url);
  const parts = outlineOf(page, kindOf);
  takeOffBeside(page.childNodes);
  if (isDeclined(url, textInMain)) {
    takeOffAroundMain(page.childNodes);
  }
  const found = new Readability(page, { keepClasses: true, serializer: (node) => node }).parse();
  if (found === null) {
    return { kind: "elsewhere", reason: "no story was found on the page" };
  }
  let nodes: StoryNode[];
  try {
    nodes = storyNodes(found.content.childNodes);
  } catch (error) {
    if (error instanceof PageInside) {
      return { kind: "elsewhere", reason: `the story holds another page: ${error.message}` };
    }
    throw error;
  }
  const blocks = storyOnly(wholeStory(nodes, url) ?? []);
  if (blocks.length === 0 || stopsShort(blocks)) {
    return { kind: "elsewhere", reason: "the story isn't whole, or holds something the paper can't show" };
  }
  const lines = blocks.map(textOf);
  if (areDoor(lines)) {
    return { kind: "elsewhere", reason: "the page asks for something before it shows the story" };
  }
  if (lines.some(namesNextPage)) {
    return { kind: "elsewhere", reason: "the story has more pages" };
  }
  const { authors, copy } = pageData(tidy.data);
  const missing = missingFrom(parts, { story: lines, title: found.title, copy });
  if (missing !== null) {
    return { kind: "elsewhere", reason: missing };
  }
  const text = lines.join(" ");
  if (lettersOf(text).length < lettersOf(copy).length * leastOfOwnCopy) {
    return { kind: "elsewhere", reason: "the page's own copy of the story is longer" };
  }
  if (wordsIn(text) <= Math.max(wordsIn(excerpt ?? ""), copy === "" ? fewestWords : 0)) {
    return { kind: "elsewhere", reason: "the page holds too few words, or no more than the feed" };
  }
  const byline = authorIn(found.byline);
  const isAuthor = byline !== null && !isPublisher(byline, found.siteName ?? "");
  const author = authors.length > 0 ? authors.join(", ") : isAuthor ? byline : null;
  const licence = licenceOn(tidy.licences, url);
  return { kind: "whole", blocks, author, licence, picturesLeftOut: holdsPicture(parts, lines) };
}
