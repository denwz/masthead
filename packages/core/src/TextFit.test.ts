import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { lineCount, namesPerLine, rememberingMeasure, textWidth, widestWord } from "./TextFit.ts";

const measure = rememberingMeasure();

/** Measured in Libre Caslon Condensed 700, the headline face, with fontTools: the font's own widths, as a share of the size. */
const measured = {
  "Coastal towns agree a shared plan to hold back winter storms": 25.11,
  Kindercarnavalsoptochtvoorbereiding: 15.85,
  Rechtsschutzversicherungsgesellschaften: 17.09,
  "İstanbul Boğazı’nda balıkçılık yasağı kalktı": 17.53,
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

  it("counts the space a tight headline takes from every letter", () => {
    const headline = { size: 48, letterSpacing: -1.2 };
    const tight = widestWord(measure("The windmolenvergunning", headline), headline.size);
    assert.ok(Math.abs(tight - (textWidth("windmolenvergunning", 48) - 19 * 1.2)) < 0.001);
    assert.equal(widestWord(measure("The windmolenvergunning"), 48), textWidth("windmolenvergunning", 48));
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

describe("namesPerLine", () => {
  const row = { width: 474, gap: 8, narrowest: 100, size: 17 };

  it("sets as many names on a line as fit", () => {
    assert.equal(namesPerLine(["World", "News", "Science and technology", "Culture"], row), 4);
    assert.equal(namesPerLine(["World"], row), 1);
  });

  it("gives every name the room of the longest word among them", () => {
    assert.equal(namesPerLine(["Entertainment", "Communications", "Sport", "Culture"], row), 2);
    assert.ok((row.width - row.gap) / 2 > textWidth("Communications", row.size));
  });

  it("fills its lines evenly", () => {
    assert.equal(namesPerLine(["World", "News", "Science", "Sport", "Culture"], row), 3);
    assert.equal(namesPerLine(["World", "News", "Science", "Sport", "Culture"], { ...row, width: 740 }), 5);
  });

  it("keeps one on a line when not even one fits", () => {
    assert.equal(namesPerLine(["World", "News"], { ...row, width: 80 }), 1);
  });
});
