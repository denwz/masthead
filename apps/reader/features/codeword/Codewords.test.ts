import { describe, expect, it } from "@jest/globals";
import { codewordAnswers, codewordNumbers, codewordSize, printedLetters } from "@slowpaper/core";

import { textOfAsset } from "../back-page/StockFixture";
import { codewordsFrom } from "./Codewords";

const codewords = codewordsFrom(textOfAsset("codewords-en.txt"));
const lines = Array.from({ length: codewordSize }, (_, line) =>
  Array.from({ length: codewordSize }, (_, at) => line * codewordSize + at),
);
const turned = lines.map((_, column) => lines.map((line) => line[column] as number));

/** The numbers of each word, across and then down. */
function wordsIn(codeword: string): number[][] {
  const numbers = codewordNumbers(codeword);
  return [...lines, ...turned].flatMap((line) =>
    line
      .map((square) => numbers[square] ?? "#")
      .join(" ")
      .split("#")
      .map((word) => word.trim().split(" ").map(Number))
      .filter((word) => word.length > 1),
  );
}

const inLetters = (word: number[], letters: string): string => word.map((number) => letters[number - 1]).join("");
const year = codewords.map((codeword) => ({
  words: wordsIn(codeword),
  answers: codewordAnswers(codeword),
  begin: printedLetters(codeword),
}));
const allWords = [...new Set(year.flatMap(({ words, answers }) => words.map((word) => inLetters(word, answers))))];

/** With these letters in place, what this word can be: null when it can't be that. */
function lettersWith(word: number[], written: string, letters: string): string | null {
  const next = [...letters];
  for (const [index, number] of word.entries()) {
    const letter = written[index] as string;
    const own = next[number - 1] as string;
    if (own !== letter && (own !== " " || next.includes(letter))) {
      return null;
    }
    next[number - 1] = letter;
  }
  return next.join("");
}

/** A word of the codeword, with the words of the year that may still be it. */
type Choice = { word: number[]; written: string[] };

/** Every way to fill the codeword with words of the year, until there are two. */
function answersTo(choices: Choice[], letters: string): string[] {
  const fitting = choices
    .map(({ word, written }) => ({
      word,
      written: written.filter((one) => lettersWith(word, one, letters) !== null),
    }))
    .sort((a, b) => a.written.length - b.written.length);
  const [fewest, ...others] = fitting;
  if (fewest === undefined) {
    return [letters];
  }
  const found = new Set<string>();
  for (const one of fewest.written) {
    answersTo(others, lettersWith(fewest.word, one, letters) as string).forEach((answer) => found.add(answer));
    if (found.size > 1) {
      break;
    }
  }
  return [...found];
}

describe("the year's codewords", () => {
  it("are 365, all different, with two or three printed letters each", () => {
    expect(new Set(codewords).size).toBe(365);
    expect(year.every(({ begin }) => [2, 3].includes(begin.replaceAll(" ", "").length))).toBe(true);
  });

  it("give every letter one number, and hold words of three letters or more", () => {
    for (const { words, answers } of year) {
      expect(answers).toMatch(/^[A-Z]+$/);
      expect(new Set(answers).size).toBe(answers.length);
      expect(new Set(words.flat()).size).toBe(answers.length);
      expect(words.every((word) => word.length > 2)).toBe(true);
    }
  });

  it("have one answer each, among all the words of the year", () => {
    for (const { words, answers, begin } of year) {
      const choices = words.map((word) => ({
        word,
        written: allWords.filter(({ length }) => length === word.length),
      }));
      expect(answersTo(choices, begin)).toEqual([answers]);
    }
  });

  it("bring no word of five letters or more back within 60 days", () => {
    const last = new Map<string, number>();
    for (const [day, { words, answers }] of year.entries()) {
      for (const word of words.map((one) => inLetters(one, answers)).filter((one) => one.length > 4)) {
        expect([word, day - (last.get(word) ?? -61) > 60]).toEqual([word, true]);
        last.set(word, day);
      }
    }
  });
});
