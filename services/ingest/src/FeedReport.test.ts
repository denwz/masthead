import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { article, fetchLog, openDatabase, source, type OpenDatabase } from "@slowpaper/db";

import { buildFeedReport, renderFeedReport, reportWindow } from "./FeedReport.ts";
import { createHostQueue, type Clock } from "./HostQueue.ts";

const hourMs = 60 * 60 * 1000;

function hourly(from: string, count: number): Date[] {
  return Array.from({ length: count }, (_, index) => new Date(Date.parse(from) + index * hourMs));
}

describe("report window", () => {
  it("keeps only days covered from their first to their last hour", () => {
    const window = reportWindow(hourly("2026-12-14T10:07:00Z", 7 * 24));
    assert.deepEqual(window.days, ["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    assert.equal(window.complete, true);
    assert.equal(window.hoursWithPass, 6 * 24);
    assert.equal(window.hoursInWindow, 6 * 24);
  });

  it("counts the hours GitHub skipped", () => {
    const passes = hourly("2026-12-14T23:07:00Z", 25).filter((_, index) => index !== 6 && index !== 7);
    const window = reportWindow(passes);
    assert.deepEqual(window.days, ["2026-12-15"]);
    assert.equal(window.hoursWithPass, 22);
    assert.equal(window.hoursInWindow, 24);
  });

  it("does not count the day of the first pass, which picks up the feeds' backlog", () => {
    assert.deepEqual(reportWindow(hourly("2026-12-15T00:07:00Z", 48)).days, ["2026-12-16"]);
  });

  it("falls back to the days with data, marked incomplete, when no day is covered in full", () => {
    const window = reportWindow(hourly("2026-12-13T15:07:00Z", 2));
    assert.deepEqual(window.days, ["2026-12-13"]);
    assert.equal(window.complete, false);
  });

  it("is empty before any pass", () => {
    assert.deepEqual(reportWindow([]).days, []);
  });
});

describe("feed-quality report", () => {
  let database: OpenDatabase;
  const clock: Clock = { now: () => 0, sleep: async () => undefined };

  beforeEach(async () => {
    database = await openDatabase();
    await database.migrate();
  });

  afterEach(async () => {
    await database.close();
  });

  it("scores sources from the database, sampling image widths the feed left out", async () => {
    const { db } = database;
    await db.insert(source).values({
      id: "courier",
      publisher: "The Example Courier",
      homepage: "https://courier.example",
      feedUrl: "https://courier.example/feed.xml",
      papers: ["world-desk"],
      language: "en",
      licenceMode: "link_only",
      licenceEvidence: "https://courier.example/licence",
    });
    const passes = hourly("2026-12-14T23:07:00Z", 25);
    await db
      .insert(fetchLog)
      .values(
        passes.map((startedAt) => ({ sourceId: "courier", startedAt, durationMs: 120, outcome: "fetched" as const })),
      );
    await db.insert(article).values(
      [1, 2, 3].map((index) => ({
        sourceId: "courier",
        guid: `courier-${index}`,
        canonicalUrl: `https://courier.example/news/${index}`,
        title: `Story ${index}`,
        standfirst: "Fishing boats returned to the inner harbour on Sunday, eight weeks after the storm closed it.",
        byline: "Ida Pell",
        imageUrl: `https://images.courier.example/${index}.jpg`,
        publishedAt: new Date("2026-12-15T08:00:00Z"),
        firstSeenAt: new Date("2026-12-15T09:07:00Z"),
        fetchedAt: new Date("2026-12-15T09:07:00Z"),
      })),
    );

    const probed: string[] = [];
    const report = await buildFeedReport({
      db,
      queue: createHostQueue({ gapMs: 0, clock }),
      probe: async (url) => {
        probed.push(url);
        return url.endsWith("3.jpg") ? null : 1200;
      },
    });

    assert.equal(probed.length, 3);
    const [courier] = report.sources;
    assert.equal(courier?.quality.usable, true);
    assert.equal(courier?.quality.imageShare, 1);
    assert.equal(courier?.imagesUnread, 1);
    assert.equal(courier?.quality.medianDelayMinutes, 67);

    const text = renderFeedReport(report);
    assert.match(text, /1 full day, 2026-12-15 to 2026-12-15 \(UTC\)\. Passes ran in 24 of 24 hours\./);
    assert.match(
      text,
      /\| The Example Courier \(courier\) \| World Desk \| 3 \| 100% \| 3 \| 67 min \| 100% \| 100% \| 100% \(2 of 3 sampled\) \| 0 \| usable \|/,
    );
    assert.match(
      text,
      /\| World Desk \| 1 \| 3 \| 100% \| not usable: only 1 usable source, too few new stories a day \|/,
    );
  });

  it("says so when no pass has run", async () => {
    const report = await buildFeedReport({
      db: database.db,
      queue: createHostQueue({ gapMs: 0, clock }),
      probe: async () => null,
    });
    assert.match(renderFeedReport(report), /No passes have run yet/);
  });
});
