import { type StoryElement, type StoryNode, stopsShort, type TextBlock, wholeStory } from "@slowpaper/core";
import JSDOMParser from "@mozilla/readability/JSDOMParser.js";
import Readability from "@mozilla/readability/Readability.js";

import { authorIn, besideOf, storyOnly, textOf, wordsIn } from "./BesideStory";
import { isDoor } from "./Door";
import { lettersOf, type NodeKind, outlineOf, partsWithin } from "./Outline";
import { isPublisher, pageData } from "./PageData";
import { pageInsideClass, tidyPage } from "./TidyPage";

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
  | { kind: "whole"; blocks: TextBlock[]; author: string | null; picturesLeftOut: boolean }
  /** The story opens at its publisher; the reason is for the log of a build that keeps one. */
  | { kind: "elsewhere"; reason: string };

/** What a page tells search engines and apps when its story isn't free (docs/specs/024-read-it-here.md, item 3). */
const notFree = [
  /"isAccessibleForFree"\s*:\s*"?(?:https?:\/\/schema\.org\/)?false\b/i,
  /<meta\b[^<>]*\bisAccessibleForFree\b[^<>]*\bcontent=["']?(?:https?:\/\/schema\.org\/)?false\b/i,
  /<meta\b[^<>]*\bcontent=["']?(?:https?:\/\/schema\.org\/)?false\b[^<>]*\bisAccessibleForFree\b/i,
  /<meta\b[^<>]*\barticle:content_tier\b[^<>]*\bcontent=["']?(?:locked|metered)\b/i,
  /<meta\b[^<>]*\bcontent=["']?(?:locked|metered)\b[^<>]*\barticle:content_tier\b/i,
];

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

function kindOf(node: PageNode): NodeKind | null {
  if (node.nodeType === textNode) {
    return "text";
  }
  if (node.nodeType !== elementNode) {
    return null;
  }
  const { class: classes = "", hidden, style = "" } = attributesOf(node);
  if (hidden !== undefined || hiddenStyle.test(style)) {
    return null;
  }
  if (node.localName === "table" || classes.includes(pageInsideClass)) {
    return "unprintable";
  }
  return node.localName === "img" ? "picture" : (besideOf(node, classes) ?? "element");
}

/** Takes captions and what else stands beside a story off the page, before Readability changes elements and classes. */
function takeOffBeside(nodes: readonly PageNode[]): void {
  for (const node of nodes.filter(({ nodeType }) => nodeType === elementNode)) {
    if (besideOf(node, attributesOf(node).class ?? "") !== null) {
      node.remove();
    } else {
      takeOffBeside(node.childNodes);
    }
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
  if (notFree.some((mark) => mark.test(html))) {
    return { kind: "elsewhere", reason: "the page says that it isn't free" };
  }
  const tidy = await tidyPage(html);
  if (tidy === null) {
    return { kind: "elsewhere", reason: "the page is too large to read" };
  }
  const page = new JSDOMParser().parse(tidy, url);
  const parts = outlineOf(page, kindOf);
  takeOffBeside(page.childNodes);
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
  if (lines.some(isDoor)) {
    return { kind: "elsewhere", reason: "the page asks for something before it shows the story" };
  }
  const { authors, copy } = pageData(html);
  const within = partsWithin(parts, { story: lines, title: found.title, copy });
  if (within === null) {
    return { kind: "elsewhere", reason: "a part of the page between the story's lines would be missing" };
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
  return { kind: "whole", blocks, author, picturesLeftOut: within.hasPicture };
}
