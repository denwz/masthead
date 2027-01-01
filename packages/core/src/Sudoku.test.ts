import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isSharedWith,
  isSudokuSolved,
  noDigits,
  printedDigit,
  putDigit,
  sudokuAnswers,
  sudokuOn,
  wrongDigits,
} from "./Sudoku.ts";

const answers = "534678912672195348198342567859761423426853791713924856961537284287419635345286179";
/** Everything is printed but the first two squares. */
const sudoku = `ec${answers.slice(2)}`;

describe("a sudoku", () => {
  it("prints its digits, and keeps the answer of the squares the reader fills in", () => {
    assert.equal(printedDigit(sudoku, 2), "4");
    assert.equal(printedDigit(sudoku, 0), null);
    assert.equal(sudokuAnswers(sudoku), answers);
  });

  it("is the next one every day, and begins again after the last", () => {
    const stock = ["a", "b", "c"];
    const first = "2027-01-02";
    assert.deepEqual(
      ["2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-01"].map((date) =>
        sudokuOn(date, stock, first),
      ),
      ["a", "b", "c", "a", "c"],
    );
  });

  it("knows which squares share a row, a column or a block, and that a square doesn't share with itself", () => {
    const shared = Array.from({ length: 81 }, (_, square) => square).filter((square) => isSharedWith(40, square));
    assert.equal(shared.length, 20);
    assert.ok([36, 4, 30].every((square) => shared.includes(square)));
    assert.ok(!shared.includes(0) && !shared.includes(40));
  });
});

describe("the reader's digits", () => {
  it("go in an empty square, in place of another one, and out again", () => {
    const five = putDigit(sudoku, noDigits, 0, "5");
    assert.equal(five[0], "5");
    assert.equal(putDigit(sudoku, five, 0, "6")[0], "6");
    assert.equal(putDigit(sudoku, five, 0, null), noDigits);
  });

  it("never take the place of a printed one", () => {
    assert.equal(putDigit(sudoku, noDigits, 2, "9"), noDigits);
  });

  it("are wrong when they differ from the answer, and an empty square isn't wrong yet", () => {
    assert.deepEqual(wrongDigits(sudoku, noDigits), []);
    assert.deepEqual(wrongDigits(sudoku, putDigit(sudoku, noDigits, 1, "9")), [1]);
  });

  it("solve it when every empty square holds its answer", () => {
    const half = putDigit(sudoku, noDigits, 0, "5");
    assert.equal(isSudokuSolved(sudoku, half), false);
    assert.equal(isSudokuSolved(sudoku, putDigit(sudoku, half, 1, "3")), true);
  });
});
