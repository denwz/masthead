import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  type Crossword,
  crosswordWords,
  crosswordOn,
  deleteLetter,
  isSolved,
  isWordSquare,
  noLetters,
  tapSquare,
  typeLetter,
  withCrossword,
  wrongSquares,
} from "./Crossword.ts";
import type { LayoutRow } from "./Layout.ts";

/**
 *   # P A Y #
 *   R A P I D
 *   U P P E R
 *   B E L L Y
 *   # R E D #
 */
const crossword: Crossword = {
  rows: ["#PAY#", "RAPID", "UPPER", "BELLY", "#RED#"],
  clues: {
    PAY: "Settle the bill",
    RAPID: "Very fast",
    UPPER: "Higher of the two",
    BELLY: "It rumbles",
    RED: "Colour of a London bus",
    PAPER: "You’re reading one",
    APPLE: "It keeps the doctor away",
    YIELD: "Give way",
    RUB: "Polish with a cloth",
    DRY: "Not wet",
  },
};
const words = crosswordWords(crossword);

function lettersOf(text: string): string {
  return text.replaceAll("/", "").replaceAll(".", " ");
}

describe("crosswordWords", () => {
  it("numbers the words as they are printed: by the square they start on, row by row", () => {
    assert.deepEqual(
      words.map(({ number, direction, answer }) => `${number} ${direction} ${answer}`),
      [
        "1 across PAY",
        "4 across RAPID",
        "6 across UPPER",
        "7 across BELLY",
        "8 across RED",
        "1 down PAPER",
        "2 down APPLE",
        "3 down YIELD",
        "4 down RUB",
        "5 down DRY",
      ],
    );
  });

  it("gives every word its squares and its clue", () => {
    assert.deepEqual(words[1], {
      number: 4,
      direction: "across",
      squares: [5, 6, 7, 8, 9],
      answer: "RAPID",
      clue: "Very fast",
    });
    assert.deepEqual(words[8]?.squares, [5, 10, 15]);
    assert.equal(words[8]?.clue, "Polish with a cloth");
  });

  it("refuses a crossword with a word that has no clue", () => {
    assert.throws(() => crosswordWords({ ...crossword, clues: {} }), /PAY has no clue/);
  });
});

describe("crosswordOn", () => {
  const stock = ["first", "second"];
  const first = "2027-01-02";

  it("prints one each Saturday, from the first, until none is left", () => {
    assert.deepEqual(crosswordOn("2027-01-02", stock, first), { crossword: "first", before: null });
    assert.deepEqual(crosswordOn("2027-01-09", stock, first), { crossword: "second", before: "first" });
    assert.equal(crosswordOn("2027-01-16", stock, first), null);
  });

  it("prints none on other days, or before the first", () => {
    for (const date of ["2026-12-26", "2027-01-01", "2027-01-03", "2027-01-08"]) {
      assert.equal(crosswordOn(date, stock, first), null, date);
    }
  });
});

describe("tapSquare", () => {
  it("starts across, and turns when the same square is tapped again", () => {
    const at = tapSquare(words, null, 6);
    assert.deepEqual(at, { square: 6, direction: "across" });
    assert.deepEqual(tapSquare(words, at, 6), { square: 6, direction: "down" });
  });

  it("refuses a black square", () => {
    assert.throws(() => tapSquare(words, null, 0), /No word stands on square 0/);
  });

  it("keeps the direction on another square", () => {
    assert.deepEqual(tapSquare(words, { square: 6, direction: "down" }, 7), { square: 7, direction: "down" });
  });

  it("takes the only word there is on a square of one word", () => {
    const small = crosswordWords({ rows: ["CAT", "A##", "R##"], clues: { CAT: "It purrs", CAR: "It has wheels" } });
    assert.deepEqual(tapSquare(small, { square: 0, direction: "down" }, 2), { square: 2, direction: "across" });
    assert.deepEqual(tapSquare(small, null, 3), { square: 3, direction: "down" });
    assert.deepEqual(tapSquare(small, { square: 3, direction: "down" }, 3), { square: 3, direction: "down" });
  });
});

describe("typeLetter", () => {
  it("fills the square and goes on in the word", () => {
    const next = typeLetter(words, noLetters(crossword), { square: 1, direction: "across" }, "P");
    assert.equal(next.letters, lettersOf(".P.../...../...../...../....."));
    assert.deepEqual(next.cursor, { square: 2, direction: "across" });
  });

  it("goes to the first empty square of the next unfinished word after a word's last letter", () => {
    const letters = lettersOf(".PA../RAPID/U..../...../.....");
    const next = typeLetter(words, letters, { square: 3, direction: "across" }, "Y");
    assert.deepEqual(next.cursor, { square: 11, direction: "across" });
  });

  it("goes from the last word back to the first unfinished one, and stays when all is filled", () => {
    const last = { square: 19, direction: "down" } as const;
    const nearly = lettersOf(".PAY./RAPID/U.PER/BELL./.RED.");
    assert.deepEqual(typeLetter(words, nearly, last, "Y").cursor, { square: 11, direction: "across" });
    const full = lettersOf(".PAY./RAPID/UPPER/BELL./.RED.");
    assert.deepEqual(typeLetter(words, full, last, "Y").cursor, last);
  });
});

describe("deleteLetter", () => {
  it("takes the letter out of the square, and on an empty square the one before it", () => {
    const letters = lettersOf(".PA../...../...../...../.....");
    const first = deleteLetter(words, letters, { square: 2, direction: "across" });
    assert.deepEqual(first, {
      letters: lettersOf(".P.../...../...../...../....."),
      cursor: { square: 2, direction: "across" },
    });
    assert.deepEqual(deleteLetter(words, first.letters, first.cursor), {
      letters: noLetters(crossword),
      cursor: { square: 1, direction: "across" },
    });
  });

  it("does nothing on the empty first square of a word", () => {
    const cursor = { square: 1, direction: "across" } as const;
    assert.deepEqual(deleteLetter(words, noLetters(crossword), cursor), { letters: noLetters(crossword), cursor });
  });
});

describe("wrongSquares and isSolved", () => {
  it("finds the letters that differ from the answers, and not the empty squares", () => {
    const letters = lettersOf(".PAX./R...D/...../...../.....");
    assert.deepEqual(wrongSquares(crossword, letters), [3]);
    assert.equal(isSolved(crossword, letters), false);
  });

  it("is solved when every square has its letter", () => {
    assert.equal(isSolved(crossword, lettersOf(".PAY./RAPID/UPPER/BELLY/.RED.")), true);
    assert.equal(isSolved(crossword, lettersOf(".PAY./RAPID/UPPER/BELLY/.RE..")), false);
  });

  it("tells a black square from one for a letter", () => {
    assert.equal(isWordSquare(crossword, 0), false);
    assert.equal(isWordSquare(crossword, 1), true);
  });
});

describe("withCrossword", () => {
  it("prints the crossword as the last thing before the end of the paper", () => {
    const rows = [{ kind: "quietEdition", key: "quiet" }, { key: "end" }] as LayoutRow[];
    assert.deepEqual(
      withCrossword(rows).map(({ key }) => key),
      ["quiet", "crossword", "end"],
    );
  });
});
