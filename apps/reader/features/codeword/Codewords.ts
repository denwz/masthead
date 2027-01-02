import type { Codeword } from "@slowpaper/core";

import codewordsFile from "../../assets/codewords-en.txt";
import { type Stock, stockIn } from "../back-page/Stock";

/** The date of the first one. */
export const firstCodewordDate = "2027-01-01";

/** Our own file, checked by Codewords.test.ts. */
export function codewordsFrom(text: string): readonly Codeword[] {
  return JSON.parse(text) as Codeword[];
}

/**
 * One a day for a year, in English, made by a script from words that were read one by one. Each has one answer among
 * 53,000 words.
 */
export const codewords: Stock<readonly Codeword[]> = stockIn("The codewords", codewordsFile, codewordsFrom);
