import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mastheadDaily, paperFrom } from "./Paper.ts";

describe("the provisional Paper", () => {
  it("is The Masthead Daily, with the spec's Sections, budgets, delivery time and timezone", () => {
    const paper = paperFrom(mastheadDaily, []);
    assert.equal(paper.name, "The Masthead Daily");
    assert.deepEqual(
      paper.sections.map(({ name, budget }) => [name, budget]),
      [
        ["News", 6],
        ["World", 6],
        ["Technology", 5],
        ["Sport", 5],
        ["Culture", 4],
      ],
    );
    assert.equal(paper.deliveryTime, "06:30");
    assert.equal(paper.timezone, "Europe/London");
    assert.deepEqual(paper.rules, []);
  });

  it("puts each source in its first grouping's Section, trusted as normal", () => {
    const paper = paperFrom(mastheadDaily, [
      { id: "commons-library", papers: ["morning-brief", "world-desk"] },
      { id: "field-and-stand", papers: ["sports-pages", "culture-review"] },
    ]);
    assert.deepEqual(paper.sources, [
      { sourceId: "commons-library", trust: "normal", sectionId: "news" },
      { sourceId: "field-and-stand", trust: "normal", sectionId: "sport" },
    ]);
  });

  it("leaves out a source with no grouping, or one the Paper has no Section for", () => {
    const paper = paperFrom(mastheadDaily, [
      { id: "ungrouped", papers: [] },
      { id: "elsewhere", papers: ["garden-gazette", "morning-brief"] },
    ]);
    assert.deepEqual(paper.sources, []);
  });
});
