import { describe, expect, it, jest } from "@jest/globals";
import { findStarterPaper, ownPaperFrom, parseEditionBundle, type StarterPaper } from "@slowpaper/core";

import type { FetchedJson } from "../edition/EditionSource";
import { fixturePool, ownEditionSource, poolSource } from "./OwnEdition";
import type { OwnPaperStore } from "./OwnPaperStore";

jest.mock("./OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));

const morningBrief = findStarterPaper("morning-brief") as StarterPaper;
const fixtureCopy = {
  ...ownPaperFrom(morningBrief),
  sections: [
    { id: "news", name: "News", budget: 6 },
    { id: "technology", name: "Technology", budget: 5 },
  ],
  sources: [
    { sourceId: "harbour-courier", trust: "normal" as const, sectionId: "news" },
    { sourceId: "meridian-weekly", trust: "trusted" as const, sectionId: "technology" },
  ],
};

function storeHolding(paper: typeof fixtureCopy | null): OwnPaperStore {
  return {
    current: () => (paper === null ? null : { from: "morning-brief", paper }),
    edit: async () => {
      throw new Error("not in this test");
    },
    keptAside: () => null,
    subscribe: () => () => undefined,
  };
}

function dependencies(
  fetched: FetchedJson,
  paper: typeof fixtureCopy | null = fixtureCopy,
  saved: string | null = null,
) {
  const notes: string[] = [];
  let time = 0;
  return {
    notes,
    deps: {
      fetchPool: async () => fetched,
      own: storeHolding(paper),
      store: { read: async () => saved, write: async () => undefined },
      clock: () => (time += 4),
      note: (message: string) => notes.push(message),
    },
  };
}

describe("printing the reader's own Paper", () => {
  it("prints today's Edition from the pool, as a bundle the Edition screen reads, and says how long it took", async () => {
    const { deps, notes } = dependencies({ kind: "fetched", json: fixturePool() });
    const fetched = await ownEditionSource(deps)();

    expect(fetched.kind).toBe("fetched");
    const parsed = parseEditionBundle(fetched.kind === "fetched" ? fetched.json : null);
    expect(parsed.ok).toBe(true);
    const bundle = parsed.ok ? parsed.bundle : null;
    expect(bundle?.paper.id).toBe("yours");
    const sources = new Set(
      [
        ...(bundle?.edition.frontPage ?? []),
        ...(bundle?.edition.sections.flatMap((section) => section.items) ?? []),
      ].map((item) => item.article.sourceId),
    );
    expect([...sources].sort()).toEqual(["harbour-courier", "meridian-weekly"]);
    expect(notes[0]).toMatch(/^Printed your paper for 2026-12-1\d in 4 ms: \d+ stories from 22\.$/);
  });

  it("gives back the Edition already printed from this pool, not an empty reprint of it", async () => {
    const first = await ownEditionSource(dependencies({ kind: "fetched", json: fixturePool() }).deps)();
    const saved = JSON.stringify(first.kind === "fetched" ? first.json : null);
    const { deps, notes } = dependencies({ kind: "fetched", json: fixturePool() }, fixtureCopy, saved);
    const again = await ownEditionSource(deps)();
    expect(again).toEqual({ kind: "fetched", json: JSON.parse(saved) });
    expect(notes).toEqual([]);
  });

  it("starts the next Edition after the reader's last printed one", async () => {
    const first = await ownEditionSource(dependencies({ kind: "fetched", json: fixturePool() }).deps)();
    const saved = JSON.stringify(first.kind === "fetched" ? first.json : null);
    const pool = fixturePool();
    const later = { ...pool, date: "2026-12-15", cutoff: pool.cutoff + 24 * 60 * 60 * 1000 };
    const next = await ownEditionSource(dependencies({ kind: "fetched", json: later }, fixtureCopy, saved).deps)();
    const parsed = parseEditionBundle(next.kind === "fetched" ? next.json : null);
    expect(parsed.ok && parsed.bundle.edition.windowStart).toBe(pool.cutoff);
    expect(parsed.ok && parsed.bundle.edition.storyCount).toBe(0);
  });

  it("prints afresh when the saved Edition cannot be read", async () => {
    const fetched = await ownEditionSource(
      dependencies({ kind: "fetched", json: fixturePool() }, fixtureCopy, "{").deps,
    )();
    const parsed = parseEditionBundle(fetched.kind === "fetched" ? fetched.json : null);
    expect(parsed.ok && parsed.bundle.edition.storyCount).toBeGreaterThan(0);
  });

  it("passes on being offline or a failed fetch, and fails an unusable pool or a missing Paper", async () => {
    const offline: FetchedJson = { kind: "offline", cause: "no network" };
    expect(await ownEditionSource(dependencies(offline).deps)()).toBe(offline);
    expect(await ownEditionSource(dependencies({ kind: "fetched", json: { version: 9 } }).deps)()).toEqual({
      kind: "failed",
      reason: "The story pool is unusable: pool.version is not 1",
    });
    expect(await ownEditionSource(dependencies({ kind: "fetched", json: fixturePool() }, null).deps)()).toEqual({
      kind: "failed",
      reason: "There is no paper of your own to print",
    });
  });
});

describe("poolSource", () => {
  it("fetches the pool beside the Editions, uses the fixture in development, and fails a release build without one", async () => {
    const fetchImpl = jest.fn<(url: string) => Promise<Response>>(async () => new Response("{}", { status: 200 }));
    const original = globalThis.fetch;
    globalThis.fetch = fetchImpl as unknown as typeof fetch;
    try {
      await poolSource("https://cdn.example/editions", false)();
      expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://cdn.example/editions/papers/pool/latest.json");
    } finally {
      globalThis.fetch = original;
    }
    expect(await poolSource(null, true)()).toEqual({ kind: "fetched", json: fixturePool() });
    expect((await poolSource(null, false)()).kind).toBe("failed");
  });
});
