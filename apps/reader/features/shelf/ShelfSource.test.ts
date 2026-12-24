import { describe, expect, it, jest } from "@jest/globals";

import { fetchPublishedShelf } from "./ShelfSource";

describe("fetchPublishedShelf", () => {
  it("reads papers/shelf.json under the base address", async () => {
    const fetch = jest.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ version: 1, entries: [] }));
    expect(await fetchPublishedShelf("https://cdn.example/editions")).toEqual({
      kind: "fetched",
      json: { version: 1, entries: [] },
    });
    expect(fetch.mock.calls[0]?.[0]).toBe("https://cdn.example/editions/papers/shelf.json");
    fetch.mockRestore();
  });

  it("has no shelf in a build with no address", async () => {
    expect(await fetchPublishedShelf(null)).toEqual({
      kind: "failed",
      reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build",
    });
  });
});
