import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { TextBlock } from "@slowpaper/core";

import { isMostlyCodes } from "./ArchiveRecords.ts";

function lines(...texts: string[]): TextBlock[] {
  return texts.map((text) => ({ kind: "paragraph", runs: [{ text }] }));
}

const words = (count: number): string => Array<string>(count).fill("harbour").join(" ");

describe("isMostlyCodes", () => {
  it("finds the back of a photo, a filled-in card and a crew list", () => {
    const back = lines(
      "85",
      "1D-12-338-31",
      "Harbour",
      "4Dec31 Photog: A. Marsh",
      "Men climb the wall.",
      "A369",
      "127 HB",
    );
    const card = lines("Height 1m 70.2 Head lgth 18.5 L Foot 26 Eye", "Trunk 91.1 R Ear lgth 6.1 L Cubit 48.1 Pecul");
    const crew = lines("Crew of the Harbour Star", ...Array<string>(60).fill("Marsh, A. 382-13-69 F.1c."));
    for (const record of [back, card, crew]) {
      assert.ok(isMostlyCodes(record), record[1]?.runs[0]?.text);
    }
  });

  it("keeps short captions, with or without a full stop, and signs with a number", () => {
    for (const caption of [
      "Sailors, in civilian clothing, pass out skateboards.",
      "A man floating in the harbour",
      "Diagram of a paper bag.",
      "80 schools in 24 groups",
      "A sign says “Harbour 1 mile, exit 30 in 18 miles.”",
    ]) {
      assert.ok(!isMostlyCodes(lines(caption)), caption);
    }
  });

  it("keeps a letter typed line by line, and a telegram with its codes", () => {
    const letter = lines(
      "Harbour Office",
      "April 20th 1861",
      "Sir",
      "I have the honour to",
      "leave my post of",
      "Pilot",
    );
    const telegram = lines(
      "WESTERN UNION",
      "WA021 PD",
      "HB SEP 1 1931 1158AMC",
      "THE HARBOUR OFFICE",
      "THE WALL AT 14 QUAY STREET FELL LAST NIGHT AND WE ASK YOU TO SEND MEN AND STONE",
      "BEFORE THE NEXT TIDE STOP THE PEOPLE OF THE LOWER TOWN WAIT FOR YOUR WORD",
      "A MARSH 3435 QUAY STREET",
    );
    for (const record of [letter, telegram]) {
      assert.ok(!isMostlyCodes(record), record[0]?.runs[0]?.text);
    }
  });

  it("does not take dates and counting words for codes", () => {
    const family = lines(
      "Ida Born Sept. 3, 1760",
      "Ann Born 24 Nov 1762",
      "Married 10/26/1783",
      "2nd child, 1st son, 1786",
    );
    assert.ok(!isMostlyCodes(family));
  });

  it("allows a long record a table beside its sentences", () => {
    const table = Array<string>(30).fill("Metre 39.37 inches");
    assert.ok(isMostlyCodes(lines(...table, words(30))));
    assert.ok(!isMostlyCodes(lines(...table, words(70))));
  });

  it("judges only the record's own words, and keeps one that has none", () => {
    const filed: TextBlock = { kind: "quote", runs: [{ text: "Record Group 330: 330-A 330-B 330-C 330-D" }] };
    const title: TextBlock = { kind: "heading", runs: [{ text: "262 - Walls - 1-A, 2-B, 3-C" }] };
    assert.ok(!isMostlyCodes([title, filed, ...lines("Three men stand on the wall.")]));
    assert.ok(!isMostlyCodes([title, filed]));
    assert.ok(!isMostlyCodes([]));
  });
});
