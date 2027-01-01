import type { Sudoku } from "@slowpaper/core";

import sudokusFile from "../../assets/sudokus.txt";
import { type Stock, stockIn } from "../back-page/Stock";

/** The date of the first one. */
export const firstSudokuDate = "2027-01-01";

/** Our own file, checked by Sudokus.test.ts. */
export function sudokusFrom(text: string): readonly Sudoku[] {
  return JSON.parse(text) as Sudoku[];
}

/** One a day for a year, made by a script. Each has one answer and needs no guessing. */
export const sudokus: Stock<readonly Sudoku[]> = stockIn("The sudokus", sudokusFile, sudokusFrom);
