import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { lineCount, textWidth, widestWord } from "./TextFit.ts";

/** Measured in Newsreader 600, the headline face, with fontTools: the font's own widths, as a share of the size. */
const measured = {
  "Coastal towns agree a shared plan to hold back winter storms": 27.11,
  Kindercarnavalsoptochtvoorbereiding: 17.19,
  Rechtsschutzversicherungsgesellschaften: 18.4,
  "İstanbul Boğazı’nda balıkçılık yasağı kalktı": 19.05,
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
    assert.equal(widestWord("A windmolenvergunning for the bay", 18), textWidth("windmolenvergunning", 18));
    assert.equal(widestWord("The Kellam-to-Saltmere line", 18), textWidth("Saltmere", 18));
    assert.equal(widestWord("", 18), 0);
  });

  it("knows that Chinese and Thai lines can break after any character", () => {
    assert.equal(widestWord("冬至日的报纸", 18), 18);
    assert.equal(widestWord("หนังสือพิมพ์", 18), textWidth("ห", 18));
  });
});

describe("lineCount", () => {
  it("breaks a text between its words", () => {
    const width = textWidth("Night buses", 18);
    assert.equal(lineCount("Night buses", 18, width), 1);
    assert.equal(lineCount("Night buses return", 18, width), 2);
    assert.equal(lineCount("Night buses", 18, width - 1), 2);
  });

  it("gives an empty text one line", () => {
    assert.equal(lineCount("", 18, 100), 1);
  });

  it("gives a word too wide for its column one line of its own", () => {
    assert.equal(lineCount("Windmolenvergunning now", 18, 40), 2);
  });
});
