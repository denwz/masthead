import type { BackPagePiece } from "@slowpaper/core";

/** The switches of the back page, in the editor (docs/specs/023-the-back-page.md). */
export const backPageHeading = "At the end of the paper";
export const pieceSwitches: { piece: BackPagePiece; label: string }[] = [
  { piece: "crossword", label: "Print a crossword on Saturdays" },
  { piece: "sudoku", label: "Print a sudoku every day" },
  { piece: "codeword", label: "Print a codeword every day" },
  { piece: "wordSearch", label: "Print a word search from the day’s headlines" },
  { piece: "didYouKnow", label: "Print a “Did you know” every day" },
];
export const switchWords = { on: "On", off: "Off" };
export const backPageLine = "In every paper. The clues and the facts are written by Claude, an AI.";
