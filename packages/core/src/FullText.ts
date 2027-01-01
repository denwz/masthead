import type { Article } from "./Domain.ts";
import { checked, fail, flag, listAt, objectAt, text } from "./Parse.ts";
import { tokens, truncationMark } from "./Text.ts";

/** Words of one kind in a story. A link's address is always a whole https, http or mailto one. */
export type TextRun = { text: string; em?: true; strong?: true; url?: string };

export const textBlockKinds = ["paragraph", "heading", "quote", "item"] as const;
export type TextBlockKind = (typeof textBlockKinds)[number];

/** One paragraph, heading, quoted paragraph or list item. A list item starts with its marker: "•" or its number. */
export type TextBlock = { kind: TextBlockKind; runs: TextRun[]; marker?: string };

export type Licence = { name: string; url: string };

/** A story's whole text, as its publisher's feed gave it and its licence allows (docs/specs/014-full-stories.md). */
export type FullText = {
  blocks: TextBlock[];
  /** Whether the publisher's text has pictures that are not in the paper. */
  picturesLeftOut: boolean;
  licence: Licence;
};

export const fullTextsVersion = 1;

/** The file that follows an Edition or the story pool: the full texts it can print, by article id. */
export type FullTexts = { version: typeof fullTextsVersion; texts: Record<string, FullText> };

export type ParsedFullTexts = { ok: true; texts: FullTexts } | { ok: false; reason: string };

function wordsOf(blocks: readonly TextBlock[]): string {
  return blocks
    .map((block) => block.runs.map((run) => run.text).join(""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function withoutCut(text: string): string {
  return text.replace(truncationMark, "$1");
}

/** Feeds space, quote and end the same words differently in an excerpt and in the text: only the words count. */
function letters(text: string): string {
  return tokens(text).join("");
}

/** Whether a block of the text starts this passage, which may run on into the next ones. */
function hasPassage(blocks: readonly TextBlock[], passage: string): boolean {
  const words = blocks.map((block) => letters(wordsOf([block])));
  const whole = words.join("");
  let start = 0;
  return words.some((block) => {
    const starts = whole.startsWith(passage, start);
    start += block.length;
    return starts;
  });
}

export type PrintedStory = Pick<Article, "title" | "standfirst"> & { blocks: TextBlock[] };

/**
 * A story and its full text as the Article view prints them, with nothing twice: some publishers open the text
 * with the headline, or have the standfirst as one of its paragraphs. When the feed cut the headline short, the text's own is printed whole.
 */
export function printedStory(
  article: Pick<Article, "title" | "standfirst">,
  { blocks }: Pick<FullText, "blocks">,
): PrintedStory {
  const first = blocks[0];
  const heading = first?.kind === "heading" ? wordsOf([first]) : "";
  const headline = withoutCut(article.title);
  const cutShort = headline !== article.title;
  const repeated =
    heading !== "" &&
    (cutShort
      ? letters(headline) !== "" && letters(heading).startsWith(letters(headline))
      : letters(heading) === letters(headline));
  const standfirst = article.standfirst === null ? "" : letters(withoutCut(article.standfirst));
  const rest = repeated ? blocks.slice(1) : blocks;
  return {
    title: repeated ? heading : article.title,
    standfirst: hasPassage(blocks, standfirst) ? null : article.standfirst,
    blocks: rest,
  };
}

const address = /^(https?:\/\/|mailto:)/;

function parseRun(value: unknown, path: string): TextRun {
  const fields = objectAt(value, path);
  const run: TextRun = { text: text(fields, "text", path) };
  if (fields.em === true) {
    run.em = true;
  }
  if (fields.strong === true) {
    run.strong = true;
  }
  if (fields.url !== undefined) {
    const url = text(fields, "url", path);
    run.url = address.test(url) ? url : fail(`${path}.url`, "is not an address the app opens");
  }
  return run;
}

function parseBlock(value: unknown, path: string): TextBlock {
  const fields = objectAt(value, path);
  const kind =
    textBlockKinds.find((candidate) => candidate === fields.kind) ??
    fail(`${path}.kind ${String(fields.kind)}`, "is not a block this app prints");
  const runs = listAt(fields.runs, `${path}.runs`).map((run, index) => parseRun(run, `${path}.runs[${index}]`));
  return fields.marker === undefined ? { kind, runs } : { kind, runs, marker: text(fields, "marker", path) };
}

export function parseFullText(value: unknown, path: string): FullText {
  const fields = objectAt(value, path);
  const licence = objectAt(fields.licence, `${path}.licence`);
  return {
    blocks: listAt(fields.blocks, `${path}.blocks`).map((block, index) =>
      parseBlock(block, `${path}.blocks[${index}]`),
    ),
    picturesLeftOut: flag(fields, "picturesLeftOut", path),
    licence: { name: text(licence, "name", `${path}.licence`), url: text(licence, "url", `${path}.licence`) },
  };
}

/** Reads a file of full texts; anything that does not fit is refused with the reason. */
export function parseFullTexts(json: unknown): ParsedFullTexts {
  const parsed = checked((): FullTexts => {
    const fields = objectAt(json, "fullTexts");
    if (fields.version !== fullTextsVersion) {
      fail("fullTexts.version", `is not ${fullTextsVersion}`);
    }
    const texts = Object.entries(objectAt(fields.texts, "fullTexts.texts")).map(([id, value]): [string, FullText] => [
      id,
      parseFullText(value, `fullTexts.texts.${id}`),
    ]);
    return { version: fullTextsVersion, texts: Object.fromEntries(texts) };
  });
  return parsed.ok ? { ok: true, texts: parsed.value } : parsed;
}
