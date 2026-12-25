import type { TextBlock } from "@slowpaper/core";

/** Sources whose stories are an archive's records, typed over as they are (docs/specs/002-seed-sources.md, decision 11). */
export const archiveSources: ReadonlySet<string> = new Set(["nara-todays-document"]);

const month = String.raw`(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*`;
const day = String.raw`\d{1,2}(?:st|nd|rd|th|d)?`;
const dates = new RegExp(
  [
    String.raw`\b${month}\.?\s+${day}\b`,
    String.raw`\b${day}\s+(?:day\s+of\s+)?${month}\b`,
    String.raw`\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b`,
    String.raw`\b(?:1[5-9]|20)\d\d\b(?!-)`,
  ].join("|"),
  "gi",
);
const ordinal = /^\W*\d+(?:st|nd|rd|th|d)\W*$/i;

/** Fewer say nothing: a road sign can have three. */
const fewestCodes = 4;
/** A longer record has room for a table beside its sentences. */
const longRecordWords = 150;
const mostCodes = { short: 1 / 8, long: 1 / 4 };

function wordsIn(text: string): string[] {
  return text.split(/\s+/).filter((word) => word !== "");
}

/**
 * Whether a record is codes rather than something to read, such as the back of a photo or a filled-in card: too many
 * of its words have a number in them. Dates and counting words ("2nd") don't count, as letters and captions have them
 * too. Measured on the 600 newest records of 25 Dec 2026: it finds 11, and no letter, telegram or plain caption.
 */
export function isMostlyCodes(blocks: readonly TextBlock[]): boolean {
  const text = blocks
    .filter(({ kind }) => kind === "paragraph" || kind === "item")
    .map(({ runs }) => runs.map((run) => run.text).join(""))
    .join("\n");
  const words = wordsIn(text).length;
  const codes = wordsIn(text.replace(dates, " ")).filter((word) => /\d/.test(word) && !ordinal.test(word)).length;
  return codes >= fewestCodes && codes / words > (words > longRecordWords ? mostCodes.long : mostCodes.short);
}
