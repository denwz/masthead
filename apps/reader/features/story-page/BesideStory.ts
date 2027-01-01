import type { TextBlock } from "@slowpaper/core";

import type { PageNode } from "./ReadPage";

/** The words of a picture's caption or of a label. More than this, and the frame holds a part of the story. */
const mostWords = 80;
const captionFrames = new Set(["figure", "figcaption"]);
const captionClass = /(?:^|[\s_-])caption(?![\w-])/i;

/**
 * What publishers' pages put between and around a story's paragraphs, by the names their makers give it: the reading
 * aloud, the section's name, dates, the maker's own page and hidden words.
 */
const besideClass = classStarting([
  "article-(?:copyright|meta-item)",
  "author-bio",
  "badge",
  "beyondwords",
  "category-label",
  "crossref",
  "dont-copy",
  "heading__context",
  "metadata",
  "navigation",
  "post__category",
  "screen-reader",
  "skip-?link",
  "speechify",
  "sr-only",
  "visually-?hidden",
]);
/** Links to other stories, and the newsletter: names that a part of the story can have too, such as its facts. */
const readOnClass = classStarting(["article-(?:list|related)", "ccard", "newsletter", "related"]);
const mostWordsBesideLinks = 25;

function classStarting(names: readonly string[]): RegExp {
  return new RegExp(`(?:^|[\\s_-])(?:${names.join("|")})`, "i");
}

function wordsBesideLinks(node: PageNode): number {
  if (node.localName === "a") {
    return 0;
  }
  return node.childNodes.length === 0
    ? wordsIn(node.textContent)
    : node.childNodes.reduce((words, child) => words + wordsBesideLinks(child), 0);
}

/** Longer than this, and a text has more words than that: counting them in a whole page takes long. */
const mostLetters = 2_000;

export function wordsIn(text: string): number {
  return text.split(/\s+/).filter((word) => word !== "").length;
}

/** Whether this is a picture's caption or a small part of the page that isn't the story's. */
export function besideOf(node: PageNode, classes: string): "caption" | "beside" | null {
  const isCaption = captionFrames.has(node.localName ?? "") || captionClass.test(classes);
  const isReadOn = readOnClass.test(classes);
  if (!isCaption && !isReadOn && !besideClass.test(classes)) {
    return null;
  }
  const { textContent } = node;
  if (textContent.length > mostLetters || wordsIn(textContent) > mostWords) {
    return null;
  }
  if (isCaption) {
    return "caption";
  }
  return isReadOn && wordsBesideLinks(node) > mostWordsBesideLinks ? null : "beside";
}

export function textOf(block: TextBlock): string {
  return block.runs.map((run) => run.text).join("");
}

const clockTime = /\b\d{1,2}[:.]\d{2}\b/;

/** A paper's name, a section or a time stands above a story as a few words without an end. */
function isLabel(block: TextBlock): boolean {
  const text = textOf(block).trim();
  const mostWordsInLabel = clockTime.test(text) ? 12 : 4;
  return block.kind === "paragraph" && wordsIn(text) <= mostWordsInLabel && !/[.!?…:;"”’'»)\]]$/.test(text);
}

/** A link in capitals on a line of its own asks to read another story or to sign up. */
function isCall(block: TextBlock): boolean {
  const text = textOf(block);
  return (
    block.kind === "paragraph" &&
    block.runs.every((run) => run.url !== undefined || run.text.trim() === "") &&
    text === text.toUpperCase() &&
    text !== text.toLowerCase()
  );
}

/** The subjects below a story, as links to more of the same. */
const subjects = new RegExp(
  String.raw`^(?:#\S|(?:etiketler|onderwerpen|schlagwörter|tags|themen|topics|İlgili Konular)(?![\p{L}]))`,
  "iu",
);

function isSubjects(block: TextBlock): boolean {
  return subjects.test(textOf(block).trim()) && block.runs.some((run) => run.url !== undefined);
}

const byWord = new RegExp(String.raw`^(?:geschreven door|(?:by|door|von)(?!\p{L}))[\s:—–-]*`, "iu");
const letter = new RegExp(String.raw`\p{L}`, "u");

/** The author's name, without the "by" that some pages put in it. Null when nothing is left. */
export function authorIn(byline: string | null): string | null {
  const name = (byline ?? "").replace(/\s+/g, " ").trim().replace(byWord, "");
  return letter.test(name) ? name : null;
}

/** The story without the lines that a page prints above, between and below its paragraphs. */
export function storyOnly(blocks: readonly TextBlock[]): TextBlock[] {
  const kept = blocks.filter((block) => !isCall(block));
  const start = kept.findIndex((block) => !isLabel(block));
  const end = kept.findLastIndex((block) => block.kind !== "heading" && !isSubjects(block));
  return start === -1 ? kept : kept.slice(start, end + 1);
}
