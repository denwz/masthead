import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { FetchOutcome } from "@masthead/db";

import type { StarterPaper } from "./Catalogue.ts";
import {
  assessPaper,
  assessSource,
  dailyCounts,
  imageVerdict,
  isUsableExcerpt,
  median,
  type ArticleFacts,
  type SourceQuality,
} from "./Quality.ts";

const days = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"];
const goodExcerpt =
  "A council vote on Tuesday settled the harbour budget for the next five years, after months of debate.";

function good(overrides: Partial<ArticleFacts> = {}): ArticleFacts {
  return {
    title: "Harbour budget settled",
    standfirst: goodExcerpt,
    excerptTruncated: false,
    byline: "Ida Pell",
    imageUrl: "https://courier.example/a.jpg",
    imageWidth: 1200,
    firstSeenAt: new Date("2026-12-14T09:00:00Z"),
    publishedAt: new Date("2026-12-14T08:30:00Z"),
    publishedAtEstimated: false,
    ...overrides,
  };
}

/** `perDay` articles on every day of the window. */
function week(perDay: number, overrides: Partial<ArticleFacts> = {}): ArticleFacts[] {
  return days.flatMap((day) =>
    Array.from({ length: perDay }, () =>
      good({ firstSeenAt: new Date(`${day}T09:00:00Z`), publishedAt: new Date(`${day}T08:30:00Z`), ...overrides }),
    ),
  );
}

function fetches(succeeded: number, failed: number): { outcome: FetchOutcome }[] {
  return [
    ...Array.from({ length: succeeded }, () => ({ outcome: "fetched" as const })),
    ...Array.from({ length: failed }, () => ({ outcome: "error" as const })),
  ];
}

function assess(articles: ArticleFacts[], succeeded = 168, failed = 0): SourceQuality {
  return assessSource({ fetches: fetches(succeeded, failed), articles, days, sampledImagePassRate: null });
}

describe("usable excerpt", () => {
  it("needs 80 characters", () => {
    assert.equal(isUsableExcerpt(good({ standfirst: "x".repeat(80) })), true);
    assert.equal(isUsableExcerpt(good({ standfirst: "x".repeat(79) })), false);
  });

  it("is not the headline again, not cut short and not missing", () => {
    const title = "y".repeat(90);
    assert.equal(isUsableExcerpt(good({ title, standfirst: title.toUpperCase() })), false);
    assert.equal(isUsableExcerpt(good({ excerptTruncated: true })), false);
    assert.equal(isUsableExcerpt(good({ standfirst: null })), false);
  });
});

describe("usable image", () => {
  it("is https and at least 600 pixels wide", () => {
    assert.equal(imageVerdict(good({ imageWidth: 600 })), "usable");
    assert.equal(imageVerdict(good({ imageWidth: 599 })), "unusable");
    assert.equal(imageVerdict(good({ imageUrl: "http://courier.example/a.jpg" })), "unusable");
    assert.equal(imageVerdict(good({ imageUrl: null })), "unusable");
    assert.equal(imageVerdict(good({ imageWidth: null })), "unknown");
  });
});

describe("median and daily counts", () => {
  it("takes the middle value, or the mean of the two middle values", () => {
    assert.equal(median([3, 1, 2]), 2);
    assert.equal(median([4, 1, 2, 3]), 2.5);
    assert.equal(median([]), null);
  });

  it("counts days with no articles as zero", () => {
    assert.deepEqual(dailyCounts([new Date("2026-12-15T23:59:00Z")], days.slice(0, 3)), [0, 1, 0]);
  });
});

describe("usable source", () => {
  it("passes a healthy source", () => {
    const quality = assess(week(3));
    assert.equal(quality.usable, true);
    assert.deepEqual(quality.reasons, []);
    assert.equal(quality.medianNewPerDay, 3);
    assert.equal(quality.medianDelayMinutes, 30);
  });

  it("needs 95% of fetches to succeed", () => {
    assert.equal(assess(week(3), 95, 5).usable, true);
    assert.deepEqual(assess(week(3), 94, 6).reasons, ["fetches fail too often"]);
  });

  it("needs a new article on a median day", () => {
    const sparse = good({ firstSeenAt: new Date(`${days[0]}T09:00:00Z`) });
    assert.deepEqual(assess([sparse, sparse, sparse]).reasons, ["too few new articles a day"]);
  });

  it("needs 80% usable excerpts", () => {
    const articles = [...week(4), ...week(1, { standfirst: null })];
    assert.equal(assess(articles).usable, true);
    assert.deepEqual(assess([...week(3), ...week(1, { standfirst: null })]).reasons, ["too few usable excerpts"]);
  });

  it("marks a source with too few images as text-only rather than unusable", () => {
    const quality = assess(week(3, { imageUrl: null }));
    assert.equal(quality.usable, false);
    assert.equal(quality.usableTextOnly, true);
    assert.deepEqual(quality.reasons, ["too few usable images"]);
  });

  it("estimates unknown image widths from the sampled pass rate", () => {
    const articles = week(2, { imageWidth: null });
    const sampled = (rate: number): SourceQuality =>
      assessSource({ fetches: fetches(168, 0), articles, days, sampledImagePassRate: rate });
    assert.equal(sampled(0.6).usable, true);
    assert.equal(sampled(0.4).usable, false);
  });
});

describe("usable Starter Paper", () => {
  type Candidate = { id: string; papers: StarterPaper[]; quality: SourceQuality; articles: ArticleFacts[] };

  function candidate(id: string, articles: ArticleFacts[], papers: StarterPaper[] = ["world-desk"]): Candidate {
    return { id, papers, quality: assess(articles), articles };
  }

  function paper(name: StarterPaper, candidates: Candidate[]): ReturnType<typeof assessPaper> {
    return assessPaper(name, candidates, days, new Map());
  }

  it("needs six usable sources giving 25 stories a day with half of them illustrated", () => {
    const six = Array.from({ length: 6 }, (_, index) => candidate(`s${index}`, week(5)));
    const result = paper("world-desk", six);
    assert.equal(result.usable, true);
    assert.equal(result.medianStoriesPerDay, 30);
  });

  it("fails with five usable sources", () => {
    const five = Array.from({ length: 5 }, (_, index) => candidate(`s${index}`, week(6)));
    assert.deepEqual(paper("world-desk", five).reasons, ["only 5 usable sources"]);
  });

  it("fails below 25 stories a day", () => {
    const six = Array.from({ length: 6 }, (_, index) => candidate(`s${index}`, week(4)));
    assert.deepEqual(paper("world-desk", six).reasons, ["too few new stories a day"]);
  });

  it("counts text-only sources only in the Morning Brief, and only while it has enough images overall", () => {
    const illustrated = Array.from({ length: 4 }, (_, index) =>
      candidate(`i${index}`, week(5), ["morning-brief", "world-desk"]),
    );
    const wire = Array.from({ length: 2 }, (_, index) =>
      candidate(`w${index}`, week(5, { imageUrl: null }), ["morning-brief", "world-desk"]),
    );
    assert.equal(paper("morning-brief", [...illustrated, ...wire]).usable, true);
    assert.deepEqual(paper("world-desk", [...illustrated, ...wire]).reasons, [
      "only 4 usable sources",
      "too few new stories a day",
    ]);

    const mostlyWire = [
      ...illustrated.slice(0, 2),
      ...Array.from({ length: 4 }, (_, index) =>
        candidate(`x${index}`, week(5, { imageUrl: null }), ["morning-brief"]),
      ),
    ];
    assert.deepEqual(paper("morning-brief", mostlyWire).reasons, ["too few stories with a usable image"]);
  });
});
