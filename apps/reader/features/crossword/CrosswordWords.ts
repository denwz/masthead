import type { CrosswordWord, WordDirection } from "@slowpaper/core";

/** The words around the crossword (docs/specs/023-the-back-page.md). The clues are in Crosswords.ts. */

export const crosswordTitle = "The Saturday crossword";
export const writtenByLine = "Clues written by Claude, an AI. You can leave the crossword out under “Edit this paper”.";
export const howToBegin = "Tap a square, then a letter.";
export const checkLabel = "Check";
export const showAnswersLabel = "Show the answers";
export const hideAnswersLabel = "Back to my letters";
export const deleteLabel = "Delete";
export const solvedLine = "That’s all of it.";
export const answersShownLine = "These are the answers.";
export const answersBeforeTitle = "Last Saturday’s answers";
export const directionTitle: Record<WordDirection, string> = { across: "Across", down: "Down" };

/** In the editor. */
export const crosswordHeading = "Crossword";
export const crosswordSwitch = "Print a crossword on Saturdays";
export const crosswordSwitchWords = { on: "On", off: "Off" };
export const crosswordSwitchLine = "At the end of every paper. Its clues are written by Claude, an AI.";

export function clueLine({ number, clue }: CrosswordWord): string {
  return `${number}. ${clue}`;
}

/** The clue of the word the reader is in, such as "4 across. Very fast". */
export function currentClueLine({ number, direction, clue }: CrosswordWord): string {
  return `${number} ${direction}. ${clue}`;
}

export function checkedLine(wrong: number): string {
  if (wrong === 0) {
    return "Nothing wrong so far.";
  }
  return wrong === 1 ? "One letter is wrong." : `${wrong} letters are wrong.`;
}

/** The answers in one direction, such as "Across: 1 pay, 4 rapid". */
export function answersLine(direction: WordDirection, words: CrosswordWord[]): string {
  const answers = words
    .filter((word) => word.direction === direction)
    .map(({ number, answer }) => `${number} ${answer.toLowerCase()}`);
  return `${directionTitle[direction]}: ${answers.join(", ")}.`;
}

/** What VoiceOver says for a square. */
export function squareLabel(square: {
  row: number;
  column: number;
  number: number | null;
  letter: string;
  isWrong: boolean;
}): string {
  const { row, column, number, letter, isWrong } = square;
  return [
    `Row ${row}, column ${column}`,
    ...(number === null ? [] : [`number ${number}`]),
    letter === " " ? "empty" : letter,
    ...(isWrong ? ["wrong"] : []),
  ].join(", ");
}
