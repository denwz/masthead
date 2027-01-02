/** The words around the word search (docs/specs/023-the-back-page.md). The crossword's are used for the rest. */

export const wordSearchTitle = "Word search";
export const wordSearchRule =
  "The words come from the headlines in this paper. They run across, down or diagonally, never backwards.";
export const howToFind = "Tap the first letter of a word, then its last.";
export const allFoundLine = "That’s all of them.";
export const hideWordsLabel = "Back to what I found";

/** What VoiceOver says for a word in the list. */
export function wordLabel(word: string, isFound: boolean): string {
  return isFound ? `${word.toLowerCase()}, found` : word.toLowerCase();
}

/** What VoiceOver says for a square. */
export function letterLabel(square: { row: number; column: number; letter: string; isFound: boolean }): string {
  const { row, column, letter, isFound } = square;
  return `Row ${row}, column ${column}, ${letter}${isFound ? ", found" : ""}`;
}
