import type { WordSearchLists } from "@slowpaper/core";

import headlineWordsFile from "../../assets/headline-words-en.txt";
import { type Stock, stockIn } from "../back-page/Stock";

/** Our own file: lines of words with a space between them, and after those what may not stand in the squares by chance. */
export function listsFrom(text: string): WordSearchLists {
  const [words, chance] = (JSON.parse(text) as [string[], string[]]).map((lines) => lines.join(" ").split(" "));
  return { canHide: new Set(words), neverByChance: chance ?? [] };
}

/** The words that a word search in English may hide, each picked by hand: no names, and nothing rude or grim. */
export const headlineWordLists: Stock<WordSearchLists> = stockIn(
  "The words for the word search",
  headlineWordsFile,
  listsFrom,
);
