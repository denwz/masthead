import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { toEditionBundle } from "./Bundle.ts";
import type { EditionItem } from "./Domain.ts";
import { layoutEdition, type LayoutRow } from "./Layout.ts";
import { findPlace, type LaidOut, placeAt } from "./Place.ts";
import { article, hour, paper, start } from "./testing/Builders.ts";
import { pageIn } from "./testing/Page.ts";

const standfirst = "It says what happened, where it happened and who it concerns, in words that anyone can follow.";

function items(sectionId: string, count: number, long: number[] = []): EditionItem[] {
  return Array.from({ length: count }, (_, index) => ({
    storyKey: `${sectionId}-${index + 1}`,
    article: article({
      id: `${sectionId}-${index + 1}`,
      sourceId: "source",
      title: long.includes(index + 1) ? "Rechtsschutzversicherungsgesellschaften klagen" : "Night buses return to town",
      standfirst,
      imageUrl: index % 2 === 0 ? "https://images.example/1.jpg" : null,
    }),
    score: 1,
    reasons: [{ kind: "section", sectionId, via: "source", sourceId: "source" }],
  }));
}

const frontPage = items("front", 5);
const world = items("world", 9, [3, 9]);
const tech = items("tech", 2);
const bundle = toEditionBundle(
  paper(),
  {
    paperId: "paper-1",
    windowStart: start - 24 * hour,
    cutoff: start,
    frontPage,
    sections: [
      { sectionId: "world", items: world },
      { sectionId: "tech", items: tech },
      { sectionId: "quiet", items: [] },
    ],
    storyCount: 16,
    nextDelivery: start + 24 * hour,
  },
  Object.fromEntries(["source", ...paper().sources.map((entry) => entry.sourceId)].map((id) => [id, id])),
);

function laidOut(windowWidth: number, fontScale = 1): LaidOut {
  const layout = pageIn(windowWidth, fontScale);
  return { rows: layoutEdition(bundle, layout), layout };
}

const papers = [laidOut(320), laidOut(402), laidOut(605), laidOut(834), laidOut(1210), laidOut(1376, 1.5)];

function indexOf({ rows }: LaidOut, kind: LayoutRow["kind"]): number {
  return rows.findIndex((row) => row.kind === kind);
}

describe("the reader's place", () => {
  it("is found again for every story and Section head, however the paper is laid out", () => {
    const places = [...[...frontPage, ...world, ...tech].map(({ storyKey }) => storyKey), "head:world", "head:tech"];
    for (const page of papers) {
      for (const place of places) {
        const found = findPlace(page, place);
        assert.ok(found !== null, place);
        // Stories next to each other start equally far down, and then the best of them is the place.
        const again = findPlace(page, placeAt(page, found.index, found.down) ?? "") as typeof found;
        assert.deepEqual(again.index, found.index, place);
        assert.ok(Math.abs(again.down - found.down) < 1 || page.rows[found.index]?.kind === "briefs", place);
      }
    }
  });

  it("is the story nearest the top of the screen", () => {
    const page = laidOut(834);
    const index = indexOf(page, "main");
    assert.equal(placeAt(page, index, 0), "front-1");
    const main = page.rows[index] as Extract<LayoutRow, { kind: "main" }>;
    const second = main.beside[0]?.[1]?.key as string;
    const { down } = findPlace(page, second) as { down: number };
    assert.equal(placeAt(page, index, down + 5), second);
    assert.equal(placeAt(page, index, down - 5), second);
  });

  it("is the next Section where a row holds no story", () => {
    const page = laidOut(834);
    assert.equal(placeAt(page, indexOf(page, "foot"), 40), "head:world");
    assert.equal(placeAt(page, indexOf(page, "sectionHead"), 40), "head:world");
  });

  it("is nowhere past the last story, and for a story that isn't in the paper", () => {
    const page = laidOut(834);
    assert.equal(placeAt(page, page.rows.length - 1, 0), null);
    assert.equal(findPlace(page, "another-day"), null);
  });
});
