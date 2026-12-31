import type { LayoutRow } from "./Layout.ts";

/**
 * A small crossword of the back page (docs/specs/023-the-back-page.md). Its rows hold the answers, with "#" for a
 * black square, and every answer has its clue.
 */
export type Crossword = { rows: string[]; clues: Record<string, string> };

export type WordDirection = "across" | "down";

/** A word with the squares it stands on, counted from the top left, row by row. */
export type CrosswordWord = {
  number: number;
  direction: WordDirection;
  squares: number[];
  answer: string;
  clue: string;
};

/** The square the next letter goes to, and the word it belongs to. */
export type CrosswordCursor = { square: number; direction: WordDirection };

/** What the reader filled in: one character for each square, a space where there is none. */
export type CrosswordLetters = string;

type Filled = { letters: CrosswordLetters; cursor: CrosswordCursor };

const black = "#";
const empty = " ";
const weekMs = 7 * 24 * 60 * 60 * 1000;

function answersOf({ rows }: Crossword): string {
  return rows.join("");
}

export function isWordSquare(crossword: Crossword, square: number): boolean {
  return answersOf(crossword)[square] !== black;
}

function runFrom(answers: string, start: number, step: number, end: number): number[] {
  const squares: number[] = [];
  for (let square = start; square < end && answers[square] !== black; square += step) {
    squares.push(square);
  }
  return squares;
}

/** The words of a crossword, first those across and then those down, each in the order of its number. */
export function crosswordWords(crossword: Crossword): CrosswordWord[] {
  const answers = answersOf(crossword);
  const width = answers.length / crossword.rows.length;
  const found: Record<WordDirection, Omit<CrosswordWord, "clue">[]> = { across: [], down: [] };
  let number = 0;
  for (let square = 0; square < answers.length; square += 1) {
    if (answers[square] === black) {
      continue;
    }
    const column = square % width;
    const startsAcross = column === 0 || answers[square - 1] === black;
    const startsDown = square < width || answers[square - width] === black;
    const across = startsAcross ? runFrom(answers, square, 1, square - column + width) : [];
    const down = startsDown ? runFrom(answers, square, width, answers.length) : [];
    if (across.length > 1 || down.length > 1) {
      number += 1;
    }
    for (const [direction, squares] of [
      ["across", across],
      ["down", down],
    ] as const) {
      if (squares.length > 1) {
        const answer = squares.map((at) => answers[at]).join("");
        found[direction].push({ number, direction, squares, answer });
      }
    }
  }
  return [...found.across, ...found.down].map((word) => {
    const clue = crossword.clues[word.answer];
    if (clue === undefined) {
      throw new Error(`${word.answer} has no clue`);
    }
    return { ...word, clue };
  });
}

/**
 * The crossword of a paper's date "YYYY-MM-DD", and the one of the week before for its answers: one a week, on the
 * weekday of the first. Null on other days, and when none is left.
 */
export function crosswordOn<T>(
  date: string,
  stock: readonly T[],
  first: string,
): { crossword: T; before: T | null } | null {
  const week = (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / weekMs;
  const crossword = stock[week];
  return crossword === undefined ? null : { crossword, before: stock[week - 1] ?? null };
}

/** The paper's rows with the crossword after the last story, before the end. */
export function withCrossword(rows: readonly LayoutRow[]): LayoutRow[] {
  return rows.toSpliced(-1, 0, { kind: "crossword", key: "crossword" });
}

export function noLetters(crossword: Crossword): CrosswordLetters {
  return empty.repeat(answersOf(crossword).length);
}

/** The word the cursor is in. A square always has one, in one direction or the other. */
export function wordAt(words: readonly CrosswordWord[], { square, direction }: CrosswordCursor): CrosswordWord {
  const here = words.filter(({ squares }) => squares.includes(square));
  const word = here.find((one) => one.direction === direction) ?? here[0];
  if (word === undefined) {
    throw new Error(`No word stands on square ${square}`);
  }
  return word;
}

/** Goes to a square in the direction the reader was going. A second tap on it turns to the word that crosses there. */
export function tapSquare(
  words: readonly CrosswordWord[],
  cursor: CrosswordCursor | null,
  square: number,
): CrosswordCursor {
  const going = cursor?.direction ?? "across";
  const turned = going === "across" ? "down" : "across";
  const direction = cursor?.square === square ? turned : going;
  return { square, direction: wordAt(words, { square, direction }).direction };
}

function put(letters: CrosswordLetters, square: number, letter: string): CrosswordLetters {
  return letters.slice(0, square) + letter + letters.slice(square + 1);
}

/** Where the next letter goes: on in the word, and after its last square to the next word with an empty one. */
function after(words: readonly CrosswordWord[], letters: CrosswordLetters, cursor: CrosswordCursor): CrosswordCursor {
  const word = wordAt(words, cursor);
  const following = word.squares[word.squares.indexOf(cursor.square) + 1];
  if (following !== undefined) {
    return { square: following, direction: word.direction };
  }
  const position = words.indexOf(word);
  for (const next of [...words.slice(position + 1), ...words.slice(0, position)]) {
    const square = next.squares.find((at) => letters[at] === empty);
    if (square !== undefined) {
      return { square, direction: next.direction };
    }
  }
  return cursor;
}

export function typeLetter(
  words: readonly CrosswordWord[],
  letters: CrosswordLetters,
  cursor: CrosswordCursor,
  letter: string,
): Filled {
  const filled = put(letters, cursor.square, letter);
  return { letters: filled, cursor: after(words, filled, cursor) };
}

/** Takes out the letter under the cursor, or on an empty square the one before it in the word. */
export function deleteLetter(
  words: readonly CrosswordWord[],
  letters: CrosswordLetters,
  cursor: CrosswordCursor,
): Filled {
  if (letters[cursor.square] !== empty) {
    return { letters: put(letters, cursor.square, empty), cursor };
  }
  const { squares, direction } = wordAt(words, cursor);
  const square = squares[squares.indexOf(cursor.square) - 1];
  return square === undefined
    ? { letters, cursor }
    : { letters: put(letters, square, empty), cursor: { square, direction } };
}

/** The squares with another letter than the answer's. An empty square isn't wrong yet. */
export function wrongSquares(crossword: Crossword, letters: CrosswordLetters): number[] {
  const answers = answersOf(crossword);
  return [...answers].flatMap((answer, square) =>
    answer === black || letters[square] === empty || letters[square] === answer ? [] : [square],
  );
}

export function isSolved(crossword: Crossword, letters: CrosswordLetters): boolean {
  return answersOf(crossword).replaceAll(black, empty) === letters;
}
