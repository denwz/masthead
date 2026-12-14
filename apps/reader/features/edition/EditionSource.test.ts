import { describe, expect, it, jest } from "@jest/globals";

import { editionSource, type Fetcher, fetchEditionJson } from "./EditionSource";

const url = "http://localhost:8090/edition.json";

function answering(response: Response): Fetcher {
  return jest.fn<Fetcher>(async () => response);
}

describe("fetchEditionJson", () => {
  it("returns the server's JSON", async () => {
    const fetched = await fetchEditionJson(url, answering(Response.json({ version: 1 })));
    expect(fetched).toEqual({ kind: "fetched", json: { version: 1 } });
  });

  it("calls a request that never reaches a server offline", async () => {
    const cause = new TypeError("Network request failed");
    const fetched = await fetchEditionJson(
      url,
      jest.fn<Fetcher>(async () => {
        throw cause;
      }),
    );
    expect(fetched).toEqual({ kind: "offline", cause });
  });

  it("calls an error status a failure, with the status", async () => {
    const fetched = await fetchEditionJson(url, answering(new Response("down", { status: 503 })));
    expect(fetched).toEqual({ kind: "failed", reason: `${url} answered 503` });
  });

  it("calls an answer that is not JSON a failure", async () => {
    const fetched = await fetchEditionJson(url, answering(new Response("<html>", { status: 200 })));
    expect(fetched.kind).toBe("failed");
  });
});

describe("editionSource", () => {
  it("prints the fixture Edition in a development build with no URL", async () => {
    const fetched = await editionSource(undefined, true)();
    expect(fetched.kind === "fetched" && (fetched.json as { paper: { name: string } }).paper.name).toBe(
      "The Masthead Daily",
    );
  });

  it("has no Edition in a release build with no URL", async () => {
    expect(await editionSource("", false)()).toEqual({
      kind: "failed",
      reason: "EXPO_PUBLIC_EDITION_URL was not set for this build",
    });
  });
});
