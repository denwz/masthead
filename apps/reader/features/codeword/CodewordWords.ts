/** The words around the codeword (docs/specs/023-the-back-page.md). The crossword's are used for the rest. */

export const codewordTitle = "Codeword";
export const codewordRule =
  "A crossword without clues. Each number is one letter, wherever it stands. Two are filled in.";

/** What VoiceOver says for the key of a letter that has a number already. */
export function usedLabel(letter: string): string {
  return `${letter}, used`;
}

/** What VoiceOver says for a square with a printed letter, after the rest. */
export const printedLabel = "printed";
