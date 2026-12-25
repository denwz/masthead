import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { TextBlock } from "@slowpaper/core";

import { readsAsSentences, withoutFilingLines } from "./ArchiveRecord.ts";

function lines(...texts: string[]): TextBlock[] {
  return texts.map((text) => ({ kind: "paragraph", runs: [{ text }] }));
}

describe("withoutFilingLines", () => {
  const link = (text: string): string => `<a href="https://catalog.example/id/1">${text}</a>`;

  it("takes out where the archive keeps a record, by its group or its collection", () => {
    for (const place of ["Record Group 330: Records of the Harbour", "Collection HB-ER: Ida Pell Papers"]) {
      const html = `<h2>A wall</h2><blockquote class="x"><p>${link(place)}${link("Series: Photographs")}</p></blockquote>`;
      assert.equal(withoutFilingLines(`${html}<p>It held.</p>`), "<h2>A wall</h2> <p>It held.</p>");
    }
  });

  it("keeps a quote that the record itself holds", () => {
    for (const html of [
      "<blockquote><p>The wall held.</p></blockquote>",
      "<blockquote><p>Collection of the tolls: see page 2.</p></blockquote>",
    ]) {
      assert.equal(withoutFilingLines(html), html);
    }
  });
});

describe("readsAsSentences", () => {
  it("reads a caption, and a letter with its address and signature", () => {
    assert.ok(readsAsSentences(lines("Sailors, in civilian clothing, pass out skateboards.")));
    const letter = lines(
      "THE HARBOUR OFFICE",
      "December 6, 1946",
      "Dear Mrs. Pell:",
      "I appreciated very much your note about the wall, which we are repairing stone by stone this winter.",
      "We are trying our best to finish before the spring tides, and I hope to show you the result myself.",
      "Sincerely yours,",
      "(Signature) A. Marsh",
    );
    assert.ok(readsAsSentences(letter));
  });

  it("does not read a photo's back, a list of parts or a filled-in card", () => {
    const back = lines(
      "85",
      "1D-12-338",
      "Harbour",
      "A man climbs the harbour wall at low tide.",
      "PHOTO DEPT.",
      "A369",
    );
    const parts = lines(
      "The following should be carried on hand at all times:",
      ...Array<string>(12).fill("Boiler tubes."),
    );
    const card = lines("Height 1m 70.2 Head lgth 18.5 L Foot 26 Eye", "Trunk 91.1 R Ear lgth 6.1 L Cubit 48.1 Pecul");
    for (const record of [back, parts, card]) {
      assert.ok(!readsAsSentences(record), record[0]?.runs[0]?.text);
    }
  });

  it("counts only the record's own words, and keeps one that has none", () => {
    const filed: TextBlock = { kind: "quote", runs: [{ text: "Record Group 330: Records of the Harbour" }] };
    assert.ok(readsAsSentences([filed, filed, ...lines("Three men stand on the wall.")]));
    assert.ok(readsAsSentences([{ kind: "heading", runs: [{ text: "A wall" }] }, filed]));
  });
});
