import type { WordSearchLists } from "@slowpaper/core";

import headlineWordsFile from "../../assets/headline-words-en.txt";
import { type Stock, stockIn } from "../back-page/Stock";

/** Our own file: three lists, each in lines of words with a space between them. */
export function listsFrom(text: string): WordSearchLists {
  const wordsOf = (lines: string[]): string[] => lines.join(" ").split(" ");
  const [canHide, neverByChance, grim] = JSON.parse(text) as [string[], string[], string[]];
  return { canHide: new Set(wordsOf(canHide)), neverByChance: wordsOf(neverByChance), grim: new Set(wordsOf(grim)) };
}

/** The words that a word search in English may hide, each picked by hand: hardly any names, and nothing rude or grim. */
export const headlineWordLists: Stock<WordSearchLists> = stockIn(
  "The words for the word search",
  headlineWordsFile,
  listsFrom,
);
