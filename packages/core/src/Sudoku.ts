/**
 * A sudoku of the back page (docs/specs/023-the-back-page.md): one character for each of its 81 squares, row by row.
 * A printed square is its digit. One for the reader to fill in is a letter that stands for its answer: "a" for 1, "i"
 * for 9.
 */
export type Sudoku = string;

/** What the reader filled in: one character for each square, a space where there is none. */
export type SudokuDigits = string;

export const sudokuSize = 9;

const block = 3;
const empty = " ";
const letters = "abcdefghi";
const dayMs = 24 * 60 * 60 * 1000;

export const noDigits: SudokuDigits = empty.repeat(sudokuSize * sudokuSize);

/** The sudoku of a paper's date "YYYY-MM-DD": one a day from the first date on, and again from the start after the last. */
export function sudokuOn<T>(date: string, stock: readonly T[], first: string): T {
  const day = (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / dayMs;
  return stock.at(day % stock.length) as T;
}

/** The digit printed on a square, or null where the reader fills one in. */
export function printedDigit(sudoku: Sudoku, square: number): string | null {
  const printed = sudoku[square] as string;
  return letters.includes(printed) ? null : printed;
}

export function sudokuAnswers(sudoku: Sudoku): SudokuDigits {
  return sudoku.replace(/[a-i]/g, (letter) => String(letters.indexOf(letter) + 1));
}

/** Whether another square is in the same row, column or block, and so can't hold the same digit. */
export function isSharedWith(square: number, other: number): boolean {
  const [row, column, otherRow, otherColumn] = [square, other].flatMap((at) => [
    Math.floor(at / sudokuSize),
    at % sudokuSize,
  ]) as [number, number, number, number];
  const isSameBlock =
    Math.floor(row / block) === Math.floor(otherRow / block) &&
    Math.floor(column / block) === Math.floor(otherColumn / block);
  return square !== other && (row === otherRow || column === otherColumn || isSameBlock);
}

/** Puts a digit in a square, or takes it out with null. A printed digit stays. */
export function putDigit(sudoku: Sudoku, digits: SudokuDigits, square: number, digit: string | null): SudokuDigits {
  return printedDigit(sudoku, square) === null
    ? digits.slice(0, square) + (digit ?? empty) + digits.slice(square + 1)
    : digits;
}

/** The squares with another digit than the answer. An empty square isn't wrong yet. */
export function wrongDigits(sudoku: Sudoku, digits: SudokuDigits): number[] {
  const answers = sudokuAnswers(sudoku);
  return [...digits].flatMap((digit, square) => (digit === empty || digit === answers[square] ? [] : [square]));
}

export function isSudokuSolved(sudoku: Sudoku, digits: SudokuDigits): boolean {
  const answers = sudokuAnswers(sudoku);
  return [...answers].every((answer, square) => printedDigit(sudoku, square) !== null || digits[square] === answer);
}
