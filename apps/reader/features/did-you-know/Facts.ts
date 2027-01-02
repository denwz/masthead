import type { Fact } from "@slowpaper/core";

import factsFile from "../../assets/facts-en.txt";
import { type Stock, stockIn } from "../back-page/Stock";

/** Our own file, checked by Facts.test.ts. */
export function factsFrom(text: string): readonly Fact[] {
  return JSON.parse(text) as Fact[];
}

/**
 * The facts, in English (docs/specs/023-the-back-page.md). Each is written by Claude, an AI, from the page it names, and
 * checked against that page a second time. First those of a day of the year, then those for everybody, then those for a
 * subject.
 */
export const facts: Stock<readonly Fact[]> = stockIn("The facts", factsFile, factsFrom);
