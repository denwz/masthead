import { describe, expect, it, jest } from "@jest/globals";

import { editionSource, editionsBase, type Fetcher, fetchJson, fixturePaperId } from "./EditionSource";

const url = "http://localhost:8090/edition.json";

function answering(response: Response): Fetcher {
  return jest.fn<Fetcher>(async () => response);
}

describe("fetchJson", () => {
  it("returns the server's JSON", async () => {
    const fetched = await fetchJson(url, answering(Response.json({ version: 1 })));
    expect(fetched).toEqual({ kind: "fetched", json: { version: 1 } });
  });

  const cause = new TypeError("Network request failed");
  const failing = jest.fn<Fetcher>(async () => {
    throw cause;
  });
  const noNetwork = async (): Promise<boolean> => false;
  const network = async (): Promise<boolean> => true;

  it("calls a failed request offline when the device has no network", async () => {
    expect(await fetchJson(url, failing, noNetwork)).toEqual({ kind: "offline", cause });
  });

  it("does not call a failed request offline when the device has a network", async () => {
    expect(await fetchJson(url, failing, network)).toEqual({
      kind: "failed",
      reason: `${url} could not be reached: TypeError: Network request failed`,
    });
  });

  it("gives up on a server that does not answer in time", async () => {
    const hanging = jest.fn<Fetcher>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("Aborted")));
        }),
    );
    expect(await fetchJson(url, hanging, network, 10)).toEqual({
      kind: "failed",
      reason: `${url} did not answer within 10 ms`,
    });
  });

  it("calls an error status a failure, with the status", async () => {
    const fetched = await fetchJson(url, answering(new Response("down", { status: 503 })));
    expect(fetched).toEqual({ kind: "failed", reason: `${url} answered 503` });
  });

  it("calls an answer that is not JSON a failure", async () => {
    const fetched = await fetchJson(url, answering(new Response("<html>", { status: 200 })));
    expect(fetched.kind).toBe("failed");
  });
});

describe("editionsBase", () => {
  it("is the address without its trailing slash, or null when the build has none", () => {
    expect(editionsBase("https://cdn.example/editions/")).toBe("https://cdn.example/editions");
    expect(editionsBase("")).toBeNull();
    expect(editionsBase(undefined)).toBeNull();
  });
});

describe("editionSource", () => {
  it("reads a Paper's latest Edition under the base address", async () => {
    const fetch = jest.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ version: 1 }));
    expect(await editionSource("world-desk", "https://cdn.example/editions", false)()).toEqual({
      kind: "fetched",
      json: { version: 1 },
    });
    expect(fetch.mock.calls[0]?.[0]).toBe("https://cdn.example/editions/papers/world-desk/latest.json");
    fetch.mockRestore();
  });

  it("prints the fixture Edition for its Paper in a development build with no address", async () => {
    const fetched = await editionSource(fixturePaperId, null, true)();
    expect(fetched.kind === "fetched" && (fetched.json as { paper: { name: string } }).paper.name).toBe(
      "The Morning Brief",
    );
  });

  it("has not got the other Papers' Editions in a development build with no address", async () => {
    expect((await editionSource("world-desk", null, true)()).kind).toBe("offline");
  });

  it("has no Edition in a release build with no address", async () => {
    expect(await editionSource("morning-brief", null, false)()).toEqual({
      kind: "failed",
      reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build",
    });
  });
});
