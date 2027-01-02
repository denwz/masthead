/** The words around the sudoku (docs/specs/023-the-back-page.md). */

export const sudokuTitle = "Sudoku";
export const sudokuRule = "Each row, column and block holds 1 to 9 once. There’s one answer, and no need to guess.";
export const howToBegin = "Tap a square, then a digit.";
export const checkLabel = "Check";
export const showAnswersLabel = "Show the answers";
export const hideAnswersLabel = "Back to my digits";
export const deleteLabel = "Delete";
export const solvedLine = "That’s all of it.";
export const answersShownLine = "These are the answers.";

export function checkedLine(wrong: number): string {
  if (wrong === 0) {
    return "Nothing wrong so far.";
  }
  return wrong === 1 ? "One digit is wrong." : `${wrong} digits are wrong.`;
}

/** What VoiceOver says for a square. */
export function squareLabel(square: {
  row: number;
  column: number;
  digit: string;
  isPrinted: boolean;
  isWrong: boolean;
}): string {
  const { row, column, digit, isPrinted, isWrong } = square;
  return [
    `Row ${row}, column ${column}`,
    digit === " " ? "empty" : digit,
    ...(isPrinted ? ["printed"] : []),
    ...(isWrong ? ["wrong"] : []),
  ].join(", ");
}
