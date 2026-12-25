import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { withoutFilingLines } from "./ArchiveRecord.ts";

describe("withoutFilingLines", () => {
  const link = (text: string): string => `<a href="https://catalog.example/id/1">${text}</a>`;

  it("takes out where the archive keeps a record, by its group or its collection", () => {
    for (const place of ["Record Group 330: Records of the Harbour", "Collection HB-ER: Ida Pell Papers"]) {
      const lines = `<p>${link(place)}${link("Series: Photographs")}</p>`;
      for (const filed of [`<blockquote class="x">${lines}</blockquote>`, lines]) {
        assert.equal(withoutFilingLines(`<h2>A wall</h2>${filed}<p>It held.</p>`), "<h2>A wall</h2> <p>It held.</p>");
      }
    }
  });

  it("takes out a quote that starts with the series or the file", () => {
    for (const first of ["Series: Photographs, 1882 - 1962.", "File Unit: 1947, 1947 - 1953."]) {
      const html = `<blockquote><p>${link(first)} ${link("Collection: Ida Pell Papers")}</p></blockquote><p>It held.</p>`;
      assert.equal(withoutFilingLines(html), " <p>It held.</p>");
    }
  });

  it("keeps words that the record itself holds", () => {
    for (const html of [
      "<blockquote><p>The wall held.</p></blockquote>",
      "<blockquote><p>Collection of the tolls: see page 2.</p></blockquote>",
      "<p>Series: the wall in four pictures.</p>",
    ]) {
      assert.equal(withoutFilingLines(html), html);
    }
  });
});
