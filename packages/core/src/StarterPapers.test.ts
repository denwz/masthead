import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { findStarterPaper, paperOf, starterPapers } from "./StarterPapers.ts";

describe("the Starter Papers", () => {
  it("are the four Papers of decision 2, in shelf order", () => {
    assert.deepEqual(
      starterPapers.map((paper) => paper.id),
      ["morning-brief", "world-desk", "technology-ledger", "culture-review"],
    );
  });

  it("each feed every source into one Section only", () => {
    for (const paper of starterPapers) {
      const sourceIds = paper.sections.flatMap((section) => section.sourceIds);
      assert.equal(new Set(sourceIds).size, sourceIds.length, paper.id);
    }
  });

  it("each have Sections with a budget and a source, unique ids, and at least 4 sources", () => {
    for (const paper of starterPapers) {
      const sectionIds = paper.sections.map((section) => section.id);
      assert.equal(new Set(sectionIds).size, sectionIds.length, paper.id);
      for (const section of paper.sections) {
        assert.ok(section.budget > 0, `${paper.id}/${section.id}`);
        assert.ok(section.sourceIds.length > 0, `${paper.id}/${section.id}`);
      }
      assert.ok(paper.sections.flatMap((section) => section.sourceIds).length >= 4, paper.id);
    }
  });

  it("give The Morning Brief and The World Desk sources of their own, so they rarely lead alike (decision 13)", () => {
    const sourcesOf = (id: string) => findStarterPaper(id)?.sections.flatMap((section) => section.sourceIds) ?? [];
    const morningBrief = sourcesOf("morning-brief");
    const worldDesk = sourcesOf("world-desk");
    assert.deepEqual(
      worldDesk.filter((sourceId) => morningBrief.includes(sourceId)),
      ["commons-library", "lords-library", "global-voices", "the-conversation"],
    );
    assert.deepEqual(
      worldDesk.filter((sourceId) => !morningBrief.includes(sourceId)),
      ["govuk-fcdo", "council-eu", "mongabay"],
    );
  });

  it("keep NASA, ESO and NSF out of The Morning Brief, so it doesn't print most of the Ledger (spec 015)", () => {
    const technology = findStarterPaper("morning-brief")?.sections.find((section) => section.id === "technology");
    assert.equal(technology?.name, "Science and technology");
    assert.deepEqual(technology?.sourceIds, [
      "eff",
      "conversation-tech",
      "post-parliament",
      "ncsc",
      "futurity",
      "govuk-dsit",
    ]);
  });

  it("give AI a Section of The Morning Brief, and none of the Ledger (spec 015, part B)", () => {
    const sectionNames = (id: string) => findStarterPaper(id)?.sections.map((section) => section.name);
    assert.deepEqual(sectionNames("morning-brief"), [
      "News",
      "World",
      "AI",
      "Science and technology",
      "Sport",
      "Culture",
    ]);
    assert.ok(!sectionNames("technology-ledger")?.includes("AI"));
  });

  it("deliver at 06:30 in London (decision 5)", () => {
    for (const paper of starterPapers) {
      assert.equal(paper.deliveryTime, "06:30");
      assert.equal(paper.timezone, "Europe/London");
    }
  });
});

describe("findStarterPaper", () => {
  it("finds a Starter Paper by id, and nothing for a retired Paper", () => {
    assert.equal(findStarterPaper("world-desk")?.name, "The World Desk");
    assert.equal(findStarterPaper("masthead-daily"), null);
  });
});

describe("paperOf", () => {
  const culture = findStarterPaper("culture-review");
  assert.ok(culture !== null);

  it("places each active source in its Section, at normal trust, with no rules", () => {
    const paper = paperOf(culture, new Set(["conversation-arts", "loc-blog", "unrelated"]));
    assert.deepEqual(paper.sources, [
      { sourceId: "conversation-arts", trust: "normal", sectionId: "arts" },
      { sourceId: "loc-blog", trust: "normal", sectionId: "archives" },
    ]);
    assert.deepEqual(paper.sections, [
      { id: "arts", name: "Arts", budget: 6 },
      { id: "archives", name: "Archives", budget: 6 },
    ]);
    assert.deepEqual(paper.rules, []);
    assert.equal(paper.id, "culture-review");
    assert.equal(paper.name, "The Culture Review");
    assert.equal(paper.deliveryTime, "06:30");
    assert.equal(paper.timezone, "Europe/London");
  });
});
