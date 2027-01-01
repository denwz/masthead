import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { feedSourceId, type PaperSource } from "@slowpaper/core";

import { askFeeds, type AskSiteForPaper, openingPatience } from "./AskFeeds";

const url = "https://nos.example/rss";
const sourceId = feedSourceId(url);
const now = Date.UTC(2026, 11, 14, 6, 30);
const body = `<rss><channel><item><title>Haven</title><link>https://nos.example/a</link></item></channel></rss>`;

function sourceAt(address: string): PaperSource {
  return {
    sourceId: feedSourceId(address),
    trust: "normal",
    sectionId: "news",
    feed: { url: address, name: "NOS", language: null },
  };
}

function asked(ask: AskSiteForPaper, address = url) {
  return askFeeds([sourceAt(address)], {
    ask,
    patience: openingPatience,
    declinedSites: [],
    now,
    clock: () => Date.now(),
    note: () => undefined,
  });
}

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

describe("waiting for the reader's feeds", () => {
  it.each([
    ["two seconds more than for a quick pool", 500, 2_000],
    ["five seconds in all for a slow one", 4_200, 800],
    ["not at all when the five are over", 6_000, 0],
  ])("waits %s", async (_what, poolAfterMs, waitMs) => {
    let signal: AbortSignal | undefined;
    const feeds = asked((_url, options) => {
      signal = options.signal;
      return new Promise(() => undefined);
    });
    await jest.advanceTimersByTimeAsync(poolAfterMs);
    const done = jest.fn();
    const brought = feeds.brought({ declinedSites: [], sitesWithoutPictures: [] }).then(done);
    if (waitMs > 0) {
      await jest.advanceTimersByTimeAsync(waitMs - 1);
      expect(done).not.toHaveBeenCalled();
      expect(signal?.aborted).toBe(false);
    }
    await jest.advanceTimersByTimeAsync(1);
    await brought;
    expect(done).toHaveBeenCalledWith({ stories: new Map(), missing: { [sourceId]: "noAnswer" } });
    expect(signal?.aborted).toBe(true);
  });
});

describe("a site that asked us to stop today", () => {
  it.each([
    ["the feed's own address", "nos.example"],
    ["where the feed led to", "publisher.example"],
  ])("is left out by %s", async (_what, site) => {
    const feeds = asked(async () => ({ kind: "fetched", url: "https://publisher.example/rss", body }));
    const brought = feeds.brought({ declinedSites: [site], sitesWithoutPictures: [] });
    await jest.runAllTimersAsync();
    expect(await brought).toEqual({ stories: new Map(), missing: { [sourceId]: "declined" } });
  });
});

it("prints the rest of the paper when a saved address is broken", async () => {
  const feeds = asked(async () => ({ kind: "refused", reason: "is not an address" }), "nos.example/rss");
  const brought = feeds.brought({ declinedSites: ["other.example"], sitesWithoutPictures: [] });
  await jest.runAllTimersAsync();
  expect((await brought).missing).toEqual({ [feedSourceId("nos.example/rss")]: "noAnswer" });
});

describe("a site whose pictures are switched off today", () => {
  const picture = "https://publisher.example/haven.jpg";
  const pictured = body.replace("</item>", `<enclosure url="${picture}" type="image/jpeg" length="1"/></item>`);

  it.each([
    ["nobody's", "other.example", picture],
    ["the feed's own address", "nos.example", null],
    ["where the feed led to", "publisher.example", null],
  ])("keeps its stories and loses its pictures, by %s", async (_what, site, imageUrl) => {
    const feeds = asked(async () => ({ kind: "fetched", url: "https://publisher.example/rss", body: pictured }));
    const brought = feeds.brought({ declinedSites: [], sitesWithoutPictures: [site] });
    await jest.runAllTimersAsync();
    expect((await brought).stories.get(sourceId)).toEqual([expect.objectContaining({ title: "Haven", imageUrl })]);
  });
});
