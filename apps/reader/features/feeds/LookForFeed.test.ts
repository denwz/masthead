import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import type { AskSiteForPaper } from "./AskFeeds";
import { longestLookMs, lookForFeed } from "./LookForFeed";

jest.mock("./AskSite", () => ({ askSite: jest.fn() }));

const feed = `<rss><channel><title>The Courier</title><item><title>Harbour reopens</title><link>/1</link></item></channel></rss>`;
const online = async (): Promise<boolean> => true;
const none = async (): Promise<readonly string[]> => [];

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

/** A site that never answers by itself: only giving up ends the wait, as with a real one. */
const silent: AskSiteForPaper = (_url, { signal }) =>
  new Promise((resolve) => {
    signal.addEventListener("abort", () => resolve({ kind: "unreachable", reason: "stopped" }));
  });

describe("lookForFeed", () => {
  it("finds the feed, and tells each request which sites asked us to stop", async () => {
    const ask = jest.fn<AskSiteForPaper>(async (url) => ({ kind: "fetched", url, body: feed }));
    const declinedSites = async (): Promise<readonly string[]> => ["stopped.example"];
    const { signal } = new AbortController();
    const found = await lookForFeed("courier.example/rss", { ask, hasNetwork: online, declinedSites, signal });
    expect(found).toMatchObject({ kind: "feed", feed: { title: "The Courier" } });
    expect(ask).toHaveBeenCalledWith(
      "https://courier.example/rss",
      expect.objectContaining({ declinedSites: ["stopped.example"] }),
    );
  });

  it("asks nothing offline", async () => {
    const ask = jest.fn<AskSiteForPaper>();
    const { signal } = new AbortController();
    const found = await lookForFeed("courier.example", {
      ask,
      hasNetwork: async () => false,
      declinedSites: none,
      signal,
    });
    expect(found).toEqual({ kind: "offline" });
    expect(ask).not.toHaveBeenCalled();
  });

  it("gives up after 15 seconds in all, also when the page answered and the rest didn't", async () => {
    const ask: AskSiteForPaper = (url, options) =>
      url === "https://courier.example/"
        ? Promise.resolve({ kind: "fetched", url, body: "<p>Hello</p>" })
        : silent(url, options);
    const { signal } = new AbortController();
    const found = lookForFeed("courier.example", { ask, hasNetwork: online, declinedSites: none, signal });
    await jest.advanceTimersByTimeAsync(longestLookMs);
    expect(await found).toEqual({ kind: "unreachable", reason: "took too long" });
  });

  it("stops when the reader does, also before the first request", async () => {
    const reader = new AbortController();
    const dependencies = { ask: silent, hasNetwork: online, declinedSites: none, signal: reader.signal };
    const found = lookForFeed("courier.example", dependencies);
    await jest.advanceTimersByTimeAsync(10);
    reader.abort();
    expect(await found).toMatchObject({ kind: "unreachable" });
    const asked: boolean[] = [];
    const ask: AskSiteForPaper = async (_url, { signal }) => {
      asked.push(signal.aborted);
      return { kind: "unreachable", reason: "stopped" };
    };
    expect(await lookForFeed("courier.example", { ...dependencies, ask })).toMatchObject({ kind: "unreachable" });
    expect(asked).toEqual([true]);
  });
});
