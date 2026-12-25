import { describe, expect, it, jest } from "@jest/globals";
import { findStarterPaper, itemsOf, ownPaperFrom, parseEditionBundle, type StarterPaper } from "@slowpaper/core";

import { fixturePool } from "../edition/EditionFixture";
import { type FetchedJson, fetchForDelivery } from "../edition/EditionSource";
import { type EditionDependencies, openEdition, refreshSaved } from "../edition/OpenEdition";
import { ownEditionSource, poolCutoff, poolSource } from "./OwnEdition";
import type { OwnPaperStore } from "./OwnPaperStore";

jest.mock("./OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));

const morningBrief = findStarterPaper("morning-brief") as StarterPaper;
/** 06:30 in London on 14 December 2026, served by the pool of 05Z. */
const delivery = Date.UTC(2026, 11, 14, 6, 30);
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
      earlierStore: { read: async () => null, write: async () => undefined },
      clock: () => (time += 4),
      note: (message: string) => notes.push(message),
    },
  };
}

describe("printing the reader's own Paper", () => {
  it("prints today's Edition from the pool, as a bundle the Edition screen reads, and says how long it took", async () => {
    const { deps, notes } = dependencies({ kind: "fetched", json: fixturePool() });
    const fetched = await ownEditionSource(deps)(delivery);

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
    const first = await ownEditionSource(dependencies({ kind: "fetched", json: fixturePool() }).deps)(delivery);
    const saved = JSON.stringify(first.kind === "fetched" ? first.json : null);
    const { deps, notes } = dependencies({ kind: "fetched", json: fixturePool() }, fixtureCopy, saved);
    const again = await ownEditionSource(deps)(delivery);
    expect(again).toEqual({ kind: "fetched", json: JSON.parse(saved) });
    expect(notes).toEqual([]);
  });

  it("starts the next Edition after the reader's last printed one", async () => {
    const first = await ownEditionSource(dependencies({ kind: "fetched", json: fixturePool() }).deps)(delivery);
    const saved = JSON.stringify(first.kind === "fetched" ? first.json : null);
    const pool = fixturePool();
    const later = { ...pool, date: "2026-12-15", cutoff: pool.cutoff + 24 * 60 * 60 * 1000 };
    const next = await ownEditionSource(dependencies({ kind: "fetched", json: later }, fixtureCopy, saved).deps)(
      delivery,
    );
    const parsed = parseEditionBundle(next.kind === "fetched" ? next.json : null);
    expect(parsed.ok && parsed.bundle.edition.windowStart).toBe(pool.cutoff);
    const items = parsed.ok ? itemsOf(parsed.bundle.edition) : [];
    expect(items.filter((item) => !item.reasons.some((reason) => reason.kind === "filled"))).toEqual([]);
  });

  it("keeps today's paper, not what is left of the day, on every open after a later delivery time (spec 010, item 6)", async () => {
    let saved: string | null = null;
    const store = {
      read: async () => saved,
      write: async (json: string) => {
        saved = json;
      },
    };
    const pool = fixturePool();
    const twoHoursOn = { ...pool, cutoff: pool.cutoff + 2 * 60 * 60 * 1000 };
    const { deps, notes } = dependencies({ kind: "fetched", json: pool });
    const fetchPool = async (asked: number): Promise<FetchedJson> => ({
      kind: "fetched",
      json: asked === delivery ? pool : twoHoursOn,
    });
    const phone = (deliveryTime: string): EditionDependencies => ({
      store,
      fetchEdition: ownEditionSource({ ...deps, store, fetchPool }),
      now: Date.UTC(2026, 11, 14, 9, 0),
      clock: { deliveryTime, timezone: "Europe/London" },
      log: (message) => notes.push(message),
      note: (message) => notes.push(message),
      textsStore: { read: async () => null, write: async () => undefined },
      fetchTexts: async () => ({ kind: "failed", reason: "no texts in this test" }),
      prefetch: async () => true,
    });
    const storiesOnOpening = async (deliveryTime: string): Promise<number | null> => {
      const { state, refreshAfter } = await openEdition(phone(deliveryTime));
      if (refreshAfter !== null) {
        await refreshSaved(phone(deliveryTime), refreshAfter);
      }
      return state.kind === "ready" ? state.bundle.edition.storyCount : null;
    };
    const printed = await storiesOnOpening("06:30");
    expect(printed).toBeGreaterThan(0);
    expect(await storiesOnOpening("08:30")).toBe(printed);
    expect(await storiesOnOpening("08:30")).toBe(printed);
  });

  it("prints from the pool of an earlier hour when the reader's hour was missed (spec 010, item 4)", async () => {
    const pool = fixturePool();
    const cutoff = Date.UTC(2026, 11, 14, 3, 9);
    const files = new Map([
      ["latest.json", { ...pool, cutoff: Date.UTC(2026, 11, 14, 8, 9) }],
      ["hours/2026-12-14T03Z.json", { ...pool, cutoff }],
    ]);
    const answer = async (url: string): Promise<Response> => {
      const file = files.get(url.replace("https://cdn.example/papers/pool/", ""));
      return file === undefined ? new Response("", { status: 404 }) : Response.json(file);
    };
    const fetchPool = (asked: number): Promise<FetchedJson> =>
      fetchForDelivery("https://cdn.example", "pool", asked, poolCutoff, answer, async () => true);
    const printed = await ownEditionSource({ ...dependencies({ kind: "fetched", json: pool }).deps, fetchPool })(
      delivery,
    );
    const parsed = parseEditionBundle(printed.kind === "fetched" ? printed.json : null);
    expect(parsed.ok && parsed.bundle.edition.cutoff).toBe(cutoff);
    expect(parsed.ok && parsed.bundle.edition.storyCount).toBeGreaterThan(0);
  });

  it("prints afresh when the saved Edition cannot be read", async () => {
    const fetched = await ownEditionSource(
      dependencies({ kind: "fetched", json: fixturePool() }, fixtureCopy, "{").deps,
    )(delivery);
    const parsed = parseEditionBundle(fetched.kind === "fetched" ? fetched.json : null);
    expect(parsed.ok && parsed.bundle.edition.storyCount).toBeGreaterThan(0);
  });

  describe("filling places with older stories (spec 015)", () => {
    const dayMs = 24 * 60 * 60 * 1000;
    const pool = fixturePool();

    /** A phone that saves every Edition it prints, as the Edition screen does. */
    function phone(earlier: string | null = null) {
      const files = { saved: null as string | null, earlier };
      const notes: string[] = [];
      let earlierWrites: () => Promise<void> = async () => undefined;
      const printOn = async (days: number, stories = pool.stories) => {
        const json = { ...pool, cutoff: pool.cutoff + days * dayMs, stories };
        const { deps } = dependencies({ kind: "fetched", json });
        const fetched = await ownEditionSource({
          ...deps,
          store: { read: async () => files.saved, write: async () => undefined },
          earlierStore: {
            read: async () => files.earlier,
            write: async (text) => {
              await earlierWrites();
              files.earlier = text;
            },
          },
          note: (message) => notes.push(message),
        })(delivery);
        const parsed = parseEditionBundle(fetched.kind === "fetched" ? fetched.json : null);
        if (!parsed.ok) {
          throw new Error(parsed.reason);
        }
        files.saved = JSON.stringify(parsed.bundle);
        return itemsOf(parsed.bundle.edition);
      };
      return {
        files,
        notes,
        printOn,
        refuseToKeep: () => {
          earlierWrites = async () => {
            throw new Error("The phone is full");
          };
        },
      };
    }

    it("fills tomorrow's paper with what today's had no room for, and never with what the last three printed", async () => {
      const { printOn } = phone();
      const printed = new Set((await printOn(0)).map((item) => item.storyKey));
      for (const day of [1, 2]) {
        const items = await printOn(day);
        expect(items.every((item) => item.reasons.some((reason) => reason.kind === "filled"))).toBe(true);
        expect(items.filter((item) => printed.has(item.storyKey))).toEqual([]);
        items.forEach((item) => printed.add(item.storyKey));
      }
      expect(printed.size).toBeGreaterThan(0);
    });

    it("keeps the three Editions before the saved one, newest first", async () => {
      const { files, printOn } = phone();
      for (const day of [0, 1, 2, 3, 4]) {
        await printOn(day, []);
      }
      const kept = JSON.parse(files.earlier ?? "[]") as { edition: { cutoff: number } }[];
      expect(kept.map((entry) => (entry.edition.cutoff - pool.cutoff) / dayMs)).toEqual([3, 2, 1]);
    });

    it.each([
      ["is not JSON", "{"],
      ["is not a list", "{}"],
      ["holds something that is not an Edition", "[3]"],
    ])("prints as if there were no earlier Editions when their file %s, and says so", async (_, earlier) => {
      const { notes, printOn } = phone(earlier);
      expect((await printOn(0)).length).toBeGreaterThan(0);
      expect(notes[0]).toBe("Your earlier papers could not be read, and don't count today");
    });

    it("prints all the same when the phone cannot keep the last Edition", async () => {
      const { notes, printOn, refuseToKeep } = phone();
      await printOn(0);
      refuseToKeep();
      await printOn(1);
      expect(notes).toContain("Your last paper could not be kept for later ones");
    });
  });

  it("passes on being offline or a failed fetch, and fails an unusable pool or a missing Paper", async () => {
    const offline: FetchedJson = { kind: "offline", cause: "no network" };
    expect(await ownEditionSource(dependencies(offline).deps)(delivery)).toBe(offline);
    expect(await ownEditionSource(dependencies({ kind: "fetched", json: { version: 9 } }).deps)(delivery)).toEqual({
      kind: "failed",
      reason: "The story pool is unusable: pool.version is not 1",
    });
    expect(await ownEditionSource(dependencies({ kind: "fetched", json: fixturePool() }, null).deps)(delivery)).toEqual(
      {
        kind: "failed",
        reason: "There is no paper of your own to print",
      },
    );
  });
});

describe("poolSource", () => {
  it("fetches the pool beside the Editions, uses the fixture in development, and fails a release build without one", async () => {
    const fetchImpl = jest.fn<(url: string) => Promise<Response>>(async () => new Response("{}", { status: 200 }));
    const original = globalThis.fetch;
    globalThis.fetch = fetchImpl as unknown as typeof fetch;
    try {
      await poolSource("https://cdn.example/editions", false)(delivery);
      expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://cdn.example/editions/papers/pool/hours/2026-12-14T05Z.json");
    } finally {
      globalThis.fetch = original;
    }
    expect(await poolSource(null, true)(delivery)).toEqual({ kind: "fetched", json: fixturePool() });
    expect((await poolSource(null, false)(delivery)).kind).toBe("failed");
  });
});
