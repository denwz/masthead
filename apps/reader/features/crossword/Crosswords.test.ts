import { describe, expect, it } from "@jest/globals";
import { crosswordWords } from "@slowpaper/core";

import { crosswords, firstCrosswordDate } from "./Crosswords";

const weeksBeforeAnAnswerReturns = 13;

describe("the stock of crosswords", () => {
  it("starts on a Saturday", () => {
    expect(new Date(`${firstCrosswordDate}T00:00:00Z`).getUTCDay()).toBe(6);
  });

  it.each(crosswords.map((crossword) => [crossword.rows.join("/"), crossword] as const))(
    "%s is five by five, with a clue for every word and no clue left over",
    (_, crossword) => {
      expect(crossword.rows.map((row) => row.length)).toEqual([5, 5, 5, 5, 5]);
      const answers = crosswordWords(crossword).map(({ answer }) => answer);
      expect(Object.keys(crossword.clues).sort()).toEqual([...answers].sort());
      expect(answers.every((answer) => /^[A-Z]{3,5}$/.test(answer))).toBe(true);
    },
  );

  it("crosses every letter, so that each can be found in two ways", () => {
    for (const crossword of crosswords) {
      const words = crosswordWords(crossword);
      const squares = words.flatMap((word) => word.squares);
      const letters = crossword.rows.join("").replaceAll("#", "").length;
      expect(new Set(squares).size).toBe(letters);
      expect(squares).toHaveLength(2 * letters);
    }
  });

  it("gives no answer away in a clue of the same crossword", () => {
    for (const crossword of crosswords) {
      const said = new Set(
        Object.values(crossword.clues)
          .join(" ")
          .toUpperCase()
          .match(/[A-Z]+/g),
      );
      expect(Object.keys(crossword.clues).filter((answer) => said.has(answer) || said.has(`${answer}S`))).toEqual([]);
    }
  });

  it("brings no answer back within thirteen weeks, and no clue twice", () => {
    crosswords.forEach((crossword, week) => {
      const before = crosswords.slice(Math.max(0, week - weeksBeforeAnAnswerReturns + 1), week);
      const earlier = new Set(before.flatMap(({ clues }) => Object.keys(clues)));
      expect(Object.keys(crossword.clues).filter((answer) => earlier.has(answer))).toEqual([]);
    });
    const clues = crosswords.flatMap((crossword) => Object.values(crossword.clues));
    expect(new Set(clues).size).toBe(clues.length);
  });
});
