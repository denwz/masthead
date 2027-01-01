import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { toEditionBundle } from "./Bundle.ts";
import type { EditionItem } from "./Domain.ts";
import { layoutEdition, type LayoutRow, storiesIn, withBackPage } from "./Layout.ts";
import { nothingParked, park } from "./Parked.ts";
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
        const again = findPlace(page, placeAt(page, [{ index: found.index, top: -found.down }]) ?? "") as typeof found;
        assert.deepEqual(again.index, found.index, place);
        assert.ok(Math.abs(again.down - found.down) < 1 || page.rows[found.index]?.kind === "briefs", place);
      }
    }
  });

  it("is found again in the news beside the reader's own column, further down for the rows under the first", () => {
    const layout = pageIn(1210);
    const long = items("front", 14, [7]);
    const edition = { ...bundle.edition, frontPage: long };
    const page = { layout, rows: layoutEdition({ ...bundle, edition }, layout, [], "appointments") };
    const index = indexOf(page, "frontWithSide");
    const { rows } = page.rows[index] as Extract<LayoutRow, { kind: "frontWithSide" }>;
    assert.ok(["main", "columns", "across"].every((kind) => rows.some((row) => row.kind === kind)));
    const starts = rows.map((row) => findPlace(page, storiesIn(row)[0]?.key as string));
    assert.ok(starts.every((start) => start?.index === index));
    const downs = starts.map((start) => start?.down as number);
    assert.deepEqual(
      downs,
      [...new Set(downs)].toSorted((left, right) => left - right),
    );
    for (const { storyKey } of long) {
      const { down } = findPlace(page, storyKey) as { down: number };
      const again = findPlace(page, placeAt(page, [{ index, top: -down }]) as string);
      assert.ok(Math.abs((again?.down as number) - down) < 1, storyKey);
    }
  });

  it("is the story nearest the top of the screen", () => {
    const page = laidOut(834);
    const index = indexOf(page, "main");
    assert.equal(placeAt(page, [{ index, top: 0 }]), "front-1");
    const main = page.rows[index] as Extract<LayoutRow, { kind: "main" }>;
    const second = main.beside[0]?.[1]?.key as string;
    const { down } = findPlace(page, second) as { down: number };
    assert.equal(placeAt(page, [{ index, top: -down - 5 }]), second);
    assert.equal(placeAt(page, [{ index, top: 5 - down }]), second);
  });

  it("is the head of a Section just below the top, and not the last story of the row above it", () => {
    const page = laidOut(834);
    const index = page.rows.findIndex((row) => row.key === "head:tech");
    const inView = [
      { index: index - 1, top: -600 },
      { index, top: 12 },
      { index: index + 1, top: 90 },
    ];
    assert.equal(placeAt(page, inView), "head:tech");
  });

  it("is a page the reader parked, in any width", () => {
    const link = park(nothingParked, { url: "https://parked.example/", title: null, at: start }).links;
    const [narrow, wide] = [402, 1210].map((width): LaidOut => {
      const layout = pageIn(width);
      return { rows: layoutEdition(bundle, layout, link), layout };
    }) as [LaidOut, LaidOut];
    const place = placeAt(narrow, [{ index: indexOf(narrow, "parkedLink"), top: 4 }]);
    assert.deepEqual(findPlace(wide, place as string), { index: indexOf(wide, "frontWithSide"), down: 0 });
  });

  it("is in the next row where the first holds no story", () => {
    const page = laidOut(834);
    const index = indexOf(page, "foot");
    const inView = [
      { index, top: -40 },
      { index: index + 1, top: 160 },
    ];
    assert.equal(placeAt(page, inView), "head:world");
  });

  it("is a piece of the back page for a reader who is at it", () => {
    const page = laidOut(834);
    const saturday = { ...page, rows: withBackPage(page.rows, ["crossword", "sudoku", "didYouKnow"]) };
    const index = indexOf(saturday, "crossword");
    assert.equal(placeAt(saturday, [{ index, top: -20 }]), "crossword");
    assert.deepEqual(findPlace(saturday, "crossword"), { index, down: 0 });
    assert.equal(placeAt(saturday, [{ index: index + 1, top: 0 }]), "sudoku");
    assert.equal(placeAt(saturday, [{ index: index + 2, top: 0 }]), "didYouKnow");
    assert.equal(saturday.rows[index + 3]?.kind, "end");
  });

  it("is nowhere past the last story, and for a story that isn't in the paper", () => {
    const page = laidOut(834);
    assert.equal(placeAt(page, [{ index: page.rows.length - 1, top: 0 }]), null);
    assert.equal(findPlace(page, "another-day"), null);
  });
});
