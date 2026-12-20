import { describe, expect, it, jest } from "@jest/globals";
import { parseShelf, starterPapers } from "@slowpaper/core";

import { editionFetchTimeoutMs, type FetchedJson } from "../edition/EditionSource";
import { shelfFetchTimeoutMs, shelfSource } from "./ShelfSource";

describe("shelfSource", () => {
  it("reads papers/shelf.json under the base address", async () => {
    const fetch = jest.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ version: 1, entries: [] }));
    expect(await shelfSource("https://cdn.example/editions", false)()).toEqual({
      kind: "fetched",
      json: { version: 1, entries: [] },
    });
    expect(fetch.mock.calls[0]?.[0]).toBe("https://cdn.example/editions/papers/shelf.json");
    fetch.mockRestore();
  });

  it("gives up on the shelf after two seconds, sooner than on an Edition", async () => {
    const fetchShelf = jest.fn<(url: string, timeoutMs: number) => Promise<FetchedJson>>(async () => ({
      kind: "fetched",
      json: {},
    }));
    await shelfSource("https://cdn.example/editions", false, fetchShelf)();
    expect(fetchShelf).toHaveBeenCalledWith("https://cdn.example/editions/papers/shelf.json", 2_000);
    expect(shelfFetchTimeoutMs).toBeLessThan(editionFetchTimeoutMs);
  });

  it("shows the fixture's Paper and the others by name in a development build with no address", async () => {
    const fetched = await shelfSource(null, true)();
    const parsed = fetched.kind === "fetched" ? parseShelf(fetched.json) : null;
    expect(parsed?.ok && parsed.shelf.entries.map((entry) => [entry.paperId, entry.frontPage !== null])).toEqual(
      starterPapers.map((paper) => [paper.id, paper.id === "morning-brief"]),
    );
  });

  it("has no shelf in a release build with no address", async () => {
    expect(await shelfSource(null, false)()).toEqual({
      kind: "failed",
      reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build",
    });
  });
});
