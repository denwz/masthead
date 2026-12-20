import { describe, expect, it, jest } from "@jest/globals";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { parseEditionBundle, printShelf, shelfFrontPage, starterPapers } from "@slowpaper/core";

import type { FetchedJson } from "../edition/EditionSource";
import type { SavedEditionStore } from "../edition/SavedEdition";
import { openShelf, type ShelfDependencies } from "./OpenShelf";

function fixtureBundle() {
  const parsed = parseEditionBundle(fixture);
  if (!parsed.ok) {
    throw new Error(parsed.reason);
  }
  return parsed.bundle;
}

const morningBrief = shelfFrontPage(fixtureBundle());
const shelf = printShelf(starterPapers, new Map([["morning-brief", fixtureBundle()]]), null);

function dependencies(fetched: FetchedJson, saved: Record<string, string | Error> = {}) {
  const log = jest.fn();
  const note = jest.fn();
  const storeFor = (paperId: string): SavedEditionStore => ({
    read: async () => {
      const value = saved[paperId];
      if (value instanceof Error) {
        throw value;
      }
      return value ?? null;
    },
    write: async () => undefined,
  });
  const deps: ShelfDependencies = { fetchShelf: async () => fetched, storeFor, log, note };
  return { deps, log, note };
}

describe("openShelf", () => {
  it("takes every Paper's front page from the shelf", async () => {
    const { deps } = dependencies({ kind: "fetched", json: shelf });
    const opened = await openShelf(starterPapers, deps);
    expect(opened.offline).toBe(false);
    expect([...opened.frontPages]).toEqual(
      starterPapers.map((paper) => [paper.id, paper.id === "morning-brief" ? morningBrief : null]),
    );
  });

  it("puts a Paper's saved front page where the shelf has none", async () => {
    const { deps } = dependencies({ kind: "fetched", json: shelf }, { "world-desk": JSON.stringify(fixture) });
    expect((await openShelf(starterPapers, deps)).frontPages.get("world-desk")).toEqual(morningBrief);
  });

  it("says it is offline, and shows saved front pages and descriptions, without a network", async () => {
    const cause = new TypeError("Network request failed");
    const { deps, note } = dependencies({ kind: "offline", cause }, { "morning-brief": JSON.stringify(fixture) });
    const opened = await openShelf(starterPapers, deps);
    expect(opened.offline).toBe(true);
    expect(opened.frontPages.get("morning-brief")).toEqual(morningBrief);
    expect(opened.frontPages.get("culture-review")).toBeNull();
    expect(note).toHaveBeenCalledWith("The shelf could not be fetched: offline", cause);
  });

  it("falls back to names and descriptions, and logs why, when the shelf fails or does not parse", async () => {
    const failed = dependencies({ kind: "failed", reason: "answered 503" });
    const opened = await openShelf(starterPapers, failed.deps);
    expect(opened.offline).toBe(false);
    expect([...opened.frontPages.values()]).toEqual([null, null, null, null]);
    expect(failed.log).toHaveBeenCalledWith("The shelf could not be fetched: answered 503");

    const unusable = dependencies({ kind: "fetched", json: { version: 9 } });
    await openShelf(starterPapers, unusable.deps);
    expect(unusable.log).toHaveBeenCalledWith("The shelf is unusable: shelf.version 9 is not 1");
  });

  it("logs a saved Edition it cannot read, and shows the description instead", async () => {
    const { deps, log } = dependencies(
      { kind: "failed", reason: "answered 503" },
      { "world-desk": new Error("Disk full"), "culture-review": "{}" },
    );
    const opened = await openShelf(starterPapers, deps);
    expect(opened.frontPages.get("world-desk")).toBeNull();
    expect(opened.frontPages.get("culture-review")).toBeNull();
    expect(log).toHaveBeenCalledWith(
      "The saved Edition of world-desk could not be read for the shelf",
      expect.any(Error),
    );
  });
});
