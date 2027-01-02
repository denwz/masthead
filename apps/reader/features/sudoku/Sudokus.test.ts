import { describe, expect, it } from "@jest/globals";
import { isSharedWith, noDigits, printedDigit, sudokuAnswers } from "@slowpaper/core";

import { textOfAsset } from "../back-page/StockFixture";
import { sudokusFrom } from "./Sudokus";

const sudokus = sudokusFrom(textOfAsset("sudokus.txt"));

const all = Array.from({ length: 81 }, (_, square) => square);
const shared = all.map((square) => all.filter((other) => isSharedWith(square, other)));
const digits = [..."123456789"];
const groups = Array.from({ length: 9 }, (_, group) => [
  all.filter((square) => Math.floor(square / 9) === group),
  all.filter((square) => square % 9 === group),
  all.filter((square) => Math.floor(square / 27) * 3 + Math.floor((square % 9) / 3) === group),
]).flat();

/** Fills in only what is certain: the one digit that fits in a square, or the one square in a group that takes a digit. */
function solvedWithoutGuessing(sudoku: string): string {
  const filled = all.map((square) => printedDigit(sudoku, square) ?? " ");
  const fits = (square: number, digit: string): boolean =>
    filled[square] === " " && (shared[square] as number[]).every((other) => filled[other] !== digit);
  let isMoving = true;
  while (isMoving) {
    isMoving = false;
    for (const square of all) {
      const [only, ...others] = digits.filter((digit) => fits(square, digit));
      if (only !== undefined && others.length === 0) {
        filled[square] = only;
        isMoving = true;
      }
    }
    for (const group of groups) {
      for (const digit of digits) {
        const [only, ...others] = group.filter((square) => fits(square, digit));
        if (only !== undefined && others.length === 0 && group.every((square) => filled[square] !== digit)) {
          filled[only] = digit;
          isMoving = true;
        }
      }
    }
  }
  return filled.join("");
}

describe("the year's sudokus", () => {
  it("are 365 different ones", () => {
    expect(new Set(sudokus).size).toBe(365);
    expect(sudokus.every((sudoku) => sudoku.length === noDigits.length)).toBe(true);
  });

  it("each have one answer, which certain steps alone lead to, so the reader never has to guess", () => {
    expect(sudokus.filter((sudoku) => solvedWithoutGuessing(sudoku) !== sudokuAnswers(sudoku))).toEqual([]);
  });
});
