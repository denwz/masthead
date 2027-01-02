import { type EditionBundle, itemsOf } from "./Bundle.ts";

/**
 * The word search of the back page (docs/specs/023-the-back-page.md): words from the paper's own headlines, hidden
 * between other letters. The phone makes it, the same one each time this paper is opened.
 */
export type WordSearch = {
  /** The letter of each square, row by row. */
  letters: string;
  /** Each hidden word in capitals with its squares, from its first letter to its last, in alphabetical order. */
  words: readonly HiddenWord[];
};

export type HiddenWord = { word: string; squares: readonly number[] };

/** What we wrote for it, in small letters. */
export type WordSearchLists = {
  /** The only words it may hide. */
  canHide: ReadonlySet<string>;
  /** What may not stand in the squares by chance. */
  neverByChance: readonly string[];
};

export const wordSearchSize = 9;
const fewestWords = 6;
const mostWords = 8;
/** A headline often has a word twice in other forms, such as "vote" and "voters": those are one find. */
const sameStart = 5;

const empty = " ";
/** Across, down, and diagonally down and up: nothing runs backwards. */
const steps = [
  { down: 0, right: 1 },
  { down: 1, right: 0 },
  { down: 1, right: 1 },
  { down: -1, right: 1 },
] as const;
type Step = (typeof steps)[number];

/** Numbers from 0 up to this limit, always the same ones for the same seed (mulberry32). */
type Random = (limit: number) => number;

function randomFrom(seed: string): Random {
  let state = [...seed].reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619), 2166136261);
  return (limit) => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) % limit;
  };
}

/** The list from a random place on, and then from its start. */
function fromAnywhere<T>(list: readonly T[], random: Random): T[] {
  const start = random(list.length);
  return [...list.slice(start), ...list.slice(0, start)];
}

function areOneFind(one: string, other: string): boolean {
  return one.includes(other) || other.includes(one) || one.slice(0, sameStart) === other.slice(0, sameStart);
}

/** Our sources are in English. A source the reader added may be in any language, and it may not say which. */
function isInEnglish({ paper: { rules } }: Pick<EditionBundle, "paper">, sourceId: string): boolean {
  const feed = rules?.sources.find((source) => source.sourceId === sourceId)?.feed;
  return feed === undefined || /^en\b/i.test(feed.language ?? "");
}

/** The words to hide, in small letters: a word of each headline in turn, in the paper's order. */
export function headlineWords(
  bundle: Pick<EditionBundle, "edition" | "paper">,
  canHide: ReadonlySet<string>,
): string[] {
  const ofHeadlines = itemsOf(bundle.edition)
    .filter(({ article }) => isInEnglish(bundle, article.sourceId))
    .map(({ article }) =>
      article.title
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((word) => word.length <= wordSearchSize && canHide.has(word)),
    );
  const chosen: string[] = [];
  let before: number;
  do {
    before = chosen.length;
    for (const words of ofHeadlines) {
      const next = words.find((word) => !chosen.some((other) => areOneFind(word, other)));
      if (next !== undefined && chosen.length < mostWords) {
        chosen.push(next);
      }
    }
  } while (chosen.length > before);
  return chosen;
}

function squareAt(row: number, column: number): number | null {
  const isInside = row >= 0 && row < wordSearchSize && column >= 0 && column < wordSearchSize;
  return isInside ? row * wordSearchSize + column : null;
}

/** The squares on a line through this one, `back` steps before it to `ahead` steps after it, as far as there are any. */
function lineThrough(square: number, { down, right }: Step, back: number, ahead: number): number[] {
  const row = Math.floor(square / wordSearchSize);
  const column = square % wordSearchSize;
  return Array.from({ length: back + ahead + 1 }, (_, index) => index - back).flatMap(
    (step) => squareAt(row + step * down, column + step * right) ?? [],
  );
}

/** Whether the letter on this square completes one of these. */
function completes(letters: readonly string[], square: number, never: readonly string[]): boolean {
  return steps.some((step) => {
    const line = lineThrough(square, step, wordSearchSize, wordSearchSize);
    const text = line.map((at) => letters[at]).join("");
    const here = line.indexOf(square);
    return never.some((word) => text.slice(Math.max(0, here + 1 - word.length), here + word.length).includes(word));
  });
}

function withLetters(letters: readonly string[], squares: readonly number[], word: string): string[] {
  const next = [...letters];
  squares.forEach((square, index) => (next[square] = word[index] as string));
  return next;
}

/** Every square with every direction: where a word can begin. */
const beginnings = steps.flatMap((step) =>
  Array.from({ length: wordSearchSize ** 2 }, (_, square) => ({ square, step })),
);

/** The squares for this word, from a random beginning where it fits and completes nothing that may not stand there. */
function roomFor(word: string, letters: readonly string[], never: readonly string[], random: Random): number[] | null {
  for (const { square: first, step } of fromAnywhere(beginnings, random)) {
    const line = lineThrough(first, step, 0, word.length - 1);
    const fits =
      line.length === word.length &&
      line.every((square, index) => letters[square] === empty || letters[square] === word[index]);
    if (fits) {
      const filled = withLetters(letters, line, word);
      if (!line.some((square) => completes(filled, square, never))) {
        return line;
      }
    }
  }
  return null;
}

/**
 * Hides these words, the longest first. One that finds no room is left out. Null with fewer than six: then the paper
 * prints none.
 */
export function wordSearchOf(
  words: readonly string[],
  seed: string,
  neverByChance: readonly string[],
): WordSearch | null {
  const random = randomFrom(seed);
  const never = neverByChance.map((word) => word.toUpperCase());
  let letters = Array.from({ length: wordSearchSize ** 2 }, () => empty);
  const hidden: HiddenWord[] = [];
  for (const word of words.map((one) => one.toUpperCase()).sort((a, b) => b.length - a.length)) {
    const squares = roomFor(word, letters, never, random);
    if (squares !== null) {
      letters = withLetters(letters, squares, word);
      hidden.push({ word, squares });
    }
  }
  if (hidden.length < fewestWords) {
    return null;
  }
  const ownLetters = [...hidden.map(({ word }) => word).join("")];
  // A word that stood there twice could be found in the wrong place.
  const neverAgain = [...never, ...hidden.map(({ word }) => word)];
  letters.forEach((letter, square) => {
    if (letter === empty) {
      const fitting = fromAnywhere(ownLetters, random).find(
        (own) => !completes(withLetters(letters, [square], own), square, neverAgain),
      );
      letters = withLetters(letters, [square], fitting ?? "X");
    }
  });
  return {
    letters: letters.join(""),
    words: hidden.sort((a, b) => (a.word < b.word ? -1 : 1)),
  };
}

/** The hidden word that begins on one of these squares and ends on the other. */
export function wordBetween({ words }: WordSearch, one: number, other: number): string | null {
  const found = words.find(({ squares }) => {
    const ends = [squares[0], squares.at(-1)];
    return one !== other && ends.includes(one) && ends.includes(other);
  });
  return found?.word ?? null;
}
