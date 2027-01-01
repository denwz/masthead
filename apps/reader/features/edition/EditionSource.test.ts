import { describe, expect, it, jest } from "@jest/globals";

import fixture from "@slowpaper/core/fixtures/EditionBundle.json";

import { fixturePaperId } from "./EditionFixture";
import {
  editionCutoff,
  editionSource,
  textsSource,
  editionsBase,
  type Fetcher,
  fetchForDelivery,
  fetchJson,
} from "./EditionSource";

const url = "http://localhost:8090/edition.json";

function answering(response: Response): Fetcher {
  return jest.fn<Fetcher>(async () => response);
}

describe("fetchJson", () => {
  it("returns the server's JSON", async () => {
    const fetched = await fetchJson(url, answering(Response.json({ version: 1 })));
    expect(fetched).toEqual({ kind: "fetched", json: { version: 1 } });
  });

  it("sends no cookie and keeps none the server sets", async () => {
    const fetchImpl = jest.fn<Fetcher>(async () => Response.json({ version: 1 }));
    await fetchJson(url, fetchImpl);
    expect(fetchImpl.mock.calls[0]?.[1].credentials).toBe("omit");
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

  it("gives up on an answer that starts in time and then stalls, whatever its status", async () => {
    for (const status of [200, 400]) {
      const signals: (AbortSignal | null | undefined)[] = [];
      const stalling: Fetcher = async (_url, init) => {
        signals.push(init.signal);
        return new Response(new ReadableStream(), { status });
      };
      const waited = new Promise((resolve) => {
        setTimeout(() => resolve("still waiting"), 500);
      });
      expect(await Promise.race([fetchJson(url, stalling, network, 10), waited])).toEqual({
        kind: "failed",
        reason: `${url} did not answer within 10 ms`,
      });
      expect(signals[0]?.aborted).toBe(true);
    }
  });

  it("says offline when the network goes while the answer is arriving", async () => {
    const broken: Fetcher = async () =>
      new Response(
        new ReadableStream({
          start: (controller) => controller.error(cause),
        }),
      );
    expect(await fetchJson(url, broken, noNetwork)).toEqual({ kind: "offline", cause });
  });

  it("calls an error status a failure, with the status", async () => {
    const fetched = await fetchJson(url, answering(new Response("down", { status: 503 })));
    expect(fetched).toEqual({ kind: "failed", reason: `${url} answered 503` });
  });

  it("marks a missing file, as a 404 or as Supabase's 400 with the 404 inside", async () => {
    expect(await fetchJson(url, answering(new Response("", { status: 404 })))).toEqual({
      kind: "failed",
      reason: `${url} answered 404`,
      missing: true,
    });
    const supabase = Response.json({ statusCode: "404", error: "not_found" }, { status: 400 });
    expect(await fetchJson(url, answering(supabase))).toEqual({
      kind: "failed",
      reason: `${url} answered 400`,
      missing: true,
    });
    const refused = Response.json({ statusCode: "403" }, { status: 400 });
    expect(await fetchJson(url, answering(refused))).toEqual({ kind: "failed", reason: `${url} answered 400` });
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

/** 06:30 in London on 14 December 2026, served by the Edition of 05Z. */
const delivery = Date.UTC(2026, 11, 14, 6, 30);

describe("fetchForDelivery", () => {
  const base = "https://cdn.example/editions";
  const network = async (): Promise<boolean> => true;
  const missing = (): Response => Response.json({ statusCode: "404" }, { status: 400 });

  function server(...responses: Response[]): { fetchImpl: Fetcher; urls: string[] } {
    const urls: string[] = [];
    const fetchImpl = jest.fn<Fetcher>(async (requested) => {
      urls.push(requested);
      return responses.shift() ?? new Response("", { status: 500 });
    });
    return { fetchImpl, urls };
  }

  it("fetches the hour starting an hour before the delivery, and nothing else when it is there", async () => {
    const { fetchImpl, urls } = server(Response.json(fixture));
    const fetched = await fetchForDelivery(base, "morning-brief", delivery, editionCutoff, fetchImpl, network);
    expect(fetched).toEqual({ kind: "fetched", json: fixture });
    expect(urls).toEqual([`${base}/papers/morning-brief/hours/2026-12-14T05Z.json`]);
  });

  it("falls back to the latest when the hour is missing, if it was cut off before the delivery", async () => {
    const { fetchImpl, urls } = server(missing(), Response.json(fixture));
    const fetched = await fetchForDelivery(base, "morning-brief", delivery, editionCutoff, fetchImpl, network);
    expect(fetched).toEqual({ kind: "fetched", json: fixture });
    expect(urls[1]).toBe(`${base}/papers/morning-brief/latest.json`);
  });

  const laterLatest = (): Response =>
    Response.json({ ...fixture, edition: { ...fixture.edition, cutoff: delivery + 3_600_000 } });

  it("tries the hours before a missing one, newest first, when the latest was cut off after the delivery", async () => {
    const { fetchImpl, urls } = server(missing(), laterLatest(), missing(), Response.json(fixture));
    const fetched = await fetchForDelivery(base, "morning-brief", delivery, editionCutoff, fetchImpl, network);
    expect(fetched).toEqual({ kind: "fetched", json: fixture });
    expect(urls.map((requested) => requested.replace(`${base}/papers/morning-brief/`, ""))).toEqual([
      "hours/2026-12-14T05Z.json",
      "latest.json",
      "hours/2026-12-14T04Z.json",
      "hours/2026-12-14T03Z.json",
    ]);
  });

  it("goes back six hours and no further, and refuses a latest cut off at the delivery itself", async () => {
    const early = fixture.edition.cutoff;
    const earlier = Array.from({ length: 6 }, missing);
    const { fetchImpl, urls } = server(missing(), Response.json(fixture), ...earlier, Response.json(fixture));
    const fetched = await fetchForDelivery(base, "morning-brief", early, editionCutoff, fetchImpl, network);
    expect(fetched.kind === "failed" && fetched.reason).toMatch(
      /answered 400, the latest was cut off after the delivery at .*, and the 6 hours before are missing too$/,
    );
    expect(urls).toHaveLength(8);
    expect(urls[7]).toBe(`${base}/papers/morning-brief/hours/2026-12-13T22Z.json`);
  });

  it("takes the latest when it is more than a day newer than the missing hour (spec 021, step 3)", async () => {
    const thursday = { ...fixture, edition: { ...fixture.edition, cutoff: delivery + 3 * 86_400_000 } };
    const { fetchImpl, urls } = server(missing(), Response.json(thursday));
    const fetched = await fetchForDelivery(base, "morning-brief", delivery, editionCutoff, fetchImpl, network);
    expect(fetched).toEqual({ kind: "fetched", json: thursday });
    expect(urls).toHaveLength(2);
  });

  it("stops going back at any failure other than a missing file", async () => {
    const { fetchImpl, urls } = server(missing(), laterLatest(), new Response("down", { status: 503 }));
    const fetched = await fetchForDelivery(base, "morning-brief", delivery, editionCutoff, fetchImpl, network);
    expect(fetched.kind === "failed" && fetched.reason).toMatch(/2026-12-14T04Z\.json answered 503$/);
    expect(urls).toHaveLength(3);
  });

  it("gives all its tries together the five seconds one fetch gets", async () => {
    jest.useFakeTimers();
    try {
      const answers = [missing(), laterLatest()];
      const slow: Fetcher = (_url, _init) =>
        new Promise((resolve) => {
          const answer = answers.shift();
          if (answer !== undefined) {
            setTimeout(() => resolve(answer), 2_000);
          }
        });
      let settled: unknown = null;
      void fetchForDelivery(base, "morning-brief", delivery, editionCutoff, slow, network).then((fetched) => {
        settled = fetched;
      });
      await jest.advanceTimersByTimeAsync(4_990);
      expect(settled).toBeNull();
      await jest.advanceTimersByTimeAsync(20);
      expect(settled).toMatchObject({ kind: "failed", reason: expect.stringContaining("T04Z.json did not answer") });
    } finally {
      jest.useRealTimers();
    }
  });

  it("passes on any other failure of the hour, and of the latest", async () => {
    const down = server(new Response("down", { status: 503 }));
    const fetched = await fetchForDelivery(base, "morning-brief", delivery, editionCutoff, down.fetchImpl, network);
    expect(fetched.kind === "failed" && fetched.reason).toMatch(/answered 503$/);
    expect(down.urls).toHaveLength(1);

    const both = server(missing(), missing());
    const latest = await fetchForDelivery(base, "morning-brief", delivery, editionCutoff, both.fetchImpl, network);
    expect(latest.kind === "failed" && latest.reason).toBe(`${base}/papers/morning-brief/latest.json answered 400`);
  });

  it("leaves a latest it cannot read for the caller to reject", async () => {
    const { fetchImpl } = server(missing(), Response.json({ version: 9 }));
    expect(await fetchForDelivery(base, "morning-brief", delivery, editionCutoff, fetchImpl, network)).toEqual({
      kind: "fetched",
      json: { version: 9 },
    });
  });
});

describe("editionSource", () => {
  it("reads the reader's hourly Edition of a Paper under the base address", async () => {
    const fetch = jest.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ version: 1 }));
    expect(await editionSource("world-desk", "https://cdn.example/editions", false)(delivery)).toEqual({
      kind: "fetched",
      json: { version: 1 },
    });
    expect(fetch.mock.calls[0]?.[0]).toBe("https://cdn.example/editions/papers/world-desk/hours/2026-12-14T05Z.json");
    fetch.mockRestore();
  });

  it("prints the fixture Edition for its Paper in a development build with no address", async () => {
    const fetched = await editionSource(fixturePaperId, null, true)(delivery);
    expect(fetched.kind === "fetched" && (fetched.json as { paper: { name: string } }).paper.name).toBe(
      "The Morning Brief",
    );
  });

  it("has not got the other Papers' Editions in a development build with no address", async () => {
    expect((await editionSource("world-desk", null, true)(delivery)).kind).toBe("offline");
  });

  it("has no Edition in a release build with no address", async () => {
    expect(await editionSource("morning-brief", null, false)(delivery)).toEqual({
      kind: "failed",
      reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build",
    });
  });
});

describe("textsSource", () => {
  const textsPath = "papers/full-texts/2026-12-14T05Z-world-desk.json";

  it("reads the file an Edition names, under the base address", async () => {
    const fetch = jest.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ version: 1 }));
    expect((await textsSource("https://cdn.example/editions", false)(textsPath)).kind).toBe("fetched");
    expect(fetch.mock.calls[0]?.[0]).toBe(`https://cdn.example/editions/${textsPath}`);
    fetch.mockRestore();
  });

  it("gives the fixture's texts in a development build with no address, and none in a release build", async () => {
    expect((await textsSource(null, true)(textsPath)).kind).toBe("fetched");
    expect((await textsSource(null, false)(textsPath)).kind).toBe("failed");
  });
});
