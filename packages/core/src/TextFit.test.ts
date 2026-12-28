import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { lineCount, rememberingMeasure, textWidth, widestWord } from "./TextFit.ts";

const measure = rememberingMeasure();

/** Measured in Newsreader 500, the headline face, with fontTools: the font's own widths, as a share of the size. */
const measured = {
  "Coastal towns agree a shared plan to hold back winter storms": 26.44,
  Kindercarnavalsoptochtvoorbereiding: 16.71,
  Rechtsschutzversicherungsgesellschaften: 17.83,
  "İstanbul Boğazı’nda balıkçılık yasağı kalktı": 18.47,
};

describe("textWidth", () => {
  it("is within a tenth of the headline face's own widths", () => {
    for (const [text, share] of Object.entries(measured)) {
      const estimate = textWidth(text, 1);
      assert.ok(Math.abs(estimate / share - 1) < 0.1, `${text}: ${estimate} for ${share}`);
    }
  });

  it("grows with the text size", () => {
    assert.equal(textWidth("Slow", 20), 20 * textWidth("Slow", 1));
  });
});

describe("widestWord", () => {
  it("measures the longest part that can't be broken", () => {
    assert.equal(widestWord(measure("A windmolenvergunning for the bay"), 18), textWidth("windmolenvergunning", 18));
    assert.equal(widestWord(measure("The Kellam-to-Saltmere line"), 18), textWidth("Saltmere", 18));
    assert.equal(widestWord(measure(""), 18), 0);
  });

  it("knows that Chinese and Thai lines can break after any character", () => {
    assert.equal(widestWord(measure("冬至日的报纸"), 18), 18);
    assert.equal(widestWord(measure("หนังสือพิมพ์"), 18), textWidth("ห", 18));
  });
});

describe("lineCount", () => {
  it("breaks a text between its words", () => {
    const width = textWidth("Night buses", 18);
    assert.equal(lineCount(measure("Night buses"), 18, width), 1);
    assert.equal(lineCount(measure("Night buses return"), 18, width), 2);
    assert.equal(lineCount(measure("Night buses"), 18, width - 1), 2);
  });

  it("gives an empty text one line", () => {
    assert.equal(lineCount(measure(""), 18, 100), 1);
  });

  it("breaks a word wider than its column over as many lines as it needs", () => {
    const word = textWidth("Windmolenvergunning", 18);
    assert.equal(lineCount(measure("Windmolenvergunning"), 18, word / 2.5), 3);
    assert.equal(lineCount(measure("The Windmolenvergunning in"), 18, word / 2.5), 4);
    assert.equal(lineCount(measure("The Windmolenvergunning"), 18, word), 2);
  });
});
