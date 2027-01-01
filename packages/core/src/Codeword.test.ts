import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  codewordAnswers,
  codewordNumbers,
  isCodewordSolved,
  isPrintedNumber,
  printedLetters,
  putLetter,
  wrongNumbers,
} from "./Codeword.ts";

/** TEA across and TEN down. T is 2, E is 1, A is 4 and N is 3; E is printed. */
const codeword = `TEA######E########N########${"#".repeat(54)} ETNA E`;

describe("a codeword", () => {
  it("has a number on every square that isn't black, the same for the same letter", () => {
    const numbers = codewordNumbers(codeword);
    assert.equal(numbers.length, 81);
    assert.deepEqual(numbers.slice(0, 4), [2, 1, 4, null]);
    assert.deepEqual([numbers[9], numbers[18]], [1, 3]);
  });

  it("begins with its printed letters alone", () => {
    assert.equal(printedLetters(codeword), "E   ");
    assert.deepEqual([isPrintedNumber(codeword, 1), isPrintedNumber(codeword, 2)], [true, false]);
  });
});

describe("the reader's letters", () => {
  const begin = printedLetters(codeword);

  it("go at a number, in place of another one, and out again", () => {
    const letters = putLetter(codeword, begin, 2, "S");
    assert.equal(letters, "ES  ");
    assert.equal(putLetter(codeword, letters, 2, "T"), "ET  ");
    assert.equal(putLetter(codeword, letters, 2, null), begin);
  });

  it("have one number each: a letter put at another number leaves the first", () => {
    assert.equal(putLetter(codeword, putLetter(codeword, begin, 2, "N"), 3, "N"), "E N ");
  });

  it("never change what is printed, and can't be a letter that is", () => {
    assert.equal(putLetter(codeword, begin, 1, "T"), begin);
    assert.equal(putLetter(codeword, begin, 1, null), begin);
    assert.equal(putLetter(codeword, begin, 2, "E"), begin);
  });

  it("are wrong when they differ from the answer, and an empty number isn't wrong yet", () => {
    assert.deepEqual(wrongNumbers(codeword, begin), []);
    assert.deepEqual(wrongNumbers(codeword, "ENT "), [2, 3]);
  });

  it("solve it when every number has its letter", () => {
    assert.equal(isCodewordSolved(codeword, "ETN "), false);
    assert.equal(isCodewordSolved(codeword, codewordAnswers(codeword)), true);
  });
});
