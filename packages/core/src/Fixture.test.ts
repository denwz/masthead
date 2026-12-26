import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { parseEditionBundle } from "./Bundle.ts";
import { layoutEdition, type LayoutRow } from "./Layout.ts";

/** The made-up Edition the app's tests, the Maestro flow and development builds print (spec 004, item 4). */
const fixture: unknown = JSON.parse(
  readFileSync(new URL("../fixtures/EditionBundle.json", import.meta.url), { encoding: "utf8" }),
);

describe("the fixture Edition", () => {
  const parsed = parseEditionBundle(fixture);

  it("is a bundle the app can read", () => {
    assert.equal(parsed.ok, true);
  });

  it("prints as the signed-off designs show it", () => {
    assert.ok(parsed.ok);
    const rows = layoutEdition(parsed.bundle, {
      columns: 2,
      columnWidth: 171,
      fontScale: 1,
      singleColumnFontScale: 1.5,
    });
    const find = <K extends LayoutRow["kind"]>(kind: K): Extract<LayoutRow, { kind: K }>[] =>
      rows.filter((row): row is Extract<LayoutRow, { kind: K }> => row.kind === kind);

    assert.equal(find("lead")[0]?.story.headline, "Coastal towns agree a shared plan to hold back winter storms");
    assert.deepEqual(
      find("storyRow").map((row) => row.stories.map((story) => story.template)),
      [
        ["picture", "picture"],
        ["text", "picture"],
      ],
    );
    assert.deepEqual(
      find("sectionIndex")[0]?.sections.map(({ name, storyCount, page }) => [name, storyCount, page]),
      [
        ["News", 6, 2],
        ["World", 5, 3],
        ["Technology", 4, 4],
        ["Culture", 3, 5],
      ],
    );
    assert.deepEqual(
      find("briefs").map((row) => row.columns.flat().length),
      [2],
    );
    assert.deepEqual(find("nothingToday"), []);
    const [end] = find("end");
    assert.deepEqual([end?.storyCount, end?.sourceCount, end?.pageCount, end?.date], [23, 9, 5, "2026-12-14"]);
  });

  it("links only to example addresses and images that never load", () => {
    assert.ok(parsed.ok);
    const { edition } = parsed.bundle;
    for (const { article } of [...edition.frontPage, ...edition.sections.flatMap((section) => section.items)]) {
      assert.match(article.canonicalUrl, /^https:\/\/example\.org\//);
      assert.match(article.imageUrl ?? "https://images.slowpaper.invalid/", /^https:\/\/images\.slowpaper\.invalid\//);
    }
  });
});
