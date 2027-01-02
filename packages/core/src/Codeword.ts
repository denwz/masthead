/**
 * A codeword of the back page (docs/specs/023-the-back-page.md): a crossword without clues, in which every number is a
 * letter. Three parts with a space between them: the 81 squares row by row, with "#" for a black one; the letter of
 * each number, from 1 on; and the letters that are printed.
 */
export type Codeword = string;

/** What stands at each number, from 1 on: a letter, or a space. */
export type CodewordLetters = string;

export const codewordSize = 9;

const empty = " ";

function partsOf(codeword: Codeword): { squares: string; key: string; printed: string } {
  const [squares, key, printed] = codeword.split(" ") as [string, string, string];
  return { squares, key, printed };
}

/** The number on each square, and null on a black one. */
export function codewordNumbers(codeword: Codeword): (number | null)[] {
  const { squares, key } = partsOf(codeword);
  return [...squares].map((letter) => (letter === "#" ? null : key.indexOf(letter) + 1));
}

export function codewordAnswers(codeword: Codeword): CodewordLetters {
  return partsOf(codeword).key;
}

/** Only the printed letters: how every codeword begins. */
export function printedLetters(codeword: Codeword): CodewordLetters {
  const { key, printed } = partsOf(codeword);
  return [...key].map((letter) => (printed.includes(letter) ? letter : empty)).join("");
}

export function isPrintedNumber(codeword: Codeword, number: number): boolean {
  return printedLetters(codeword)[number - 1] !== empty;
}

/**
 * Puts a letter at a number, or takes it out with null. A letter has one number, so it leaves the one it stood at
 * before. What is printed stays.
 */
export function putLetter(
  codeword: Codeword,
  letters: CodewordLetters,
  number: number,
  letter: string | null,
): CodewordLetters {
  if (isPrintedNumber(codeword, number) || (letter !== null && printedLetters(codeword).includes(letter))) {
    return letters;
  }
  return [...letters]
    .map((own, index) => (index === number - 1 ? (letter ?? empty) : own === letter ? empty : own))
    .join("");
}

/** The numbers with another letter than the answer's. An empty one isn't wrong yet. */
export function wrongNumbers(codeword: Codeword, letters: CodewordLetters): number[] {
  const answers = codewordAnswers(codeword);
  return [...letters].flatMap((letter, index) => (letter === empty || letter === answers[index] ? [] : [index + 1]));
}

export function isCodewordSolved(codeword: Codeword, letters: CodewordLetters): boolean {
  return letters === codewordAnswers(codeword);
}
