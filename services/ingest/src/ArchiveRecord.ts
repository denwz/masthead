import type { TextBlock } from "@slowpaper/core";

/** Where an archive keeps a record, in a quote of its own between the record's title and its words. */
const filingLines = /<blockquote\b[^>]*>(?:\s|<[^>]*>)*(?:Record Group \d+|Collection \S+):[\s\S]*?<\/blockquote>/gi;

/** A line with fewer words is a label, a name or a date. */
const fewestWordsInSentence = 6;
const sentenceEnd = /[.!?:;…)"”’\]*]$/;
/** Of the 20 records in the feed on 25 Dec 2026, the readable ones had at least 0.86, the others at most 0.54. */
const leastInSentences = 0.7;

export function withoutFilingLines(html: string): string {
  return html.replace(filingLines, " ");
}

/**
 * Whether a record's words can be read: most of them are in sentences. A photo's back or a filled-in card, typed
 * over line by line, is codes and loose words (spec 002, decision 11). A record without words has only its title.
 */
export function readsAsSentences(blocks: readonly TextBlock[]): boolean {
  let words = 0;
  let inSentences = 0;
  for (const { kind, runs } of blocks) {
    if (kind !== "paragraph") {
      continue;
    }
    const text = runs
      .map((run) => run.text)
      .join("")
      .trim();
    const count = text.split(/\s+/).length;
    words += count;
    inSentences += count >= fewestWordsInSentence && sentenceEnd.test(text) ? count : 0;
  }
  return inSentences >= words * leastInSentences;
}
