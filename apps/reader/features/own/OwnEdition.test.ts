import { describe, expect, it, jest } from "@jest/globals";
import {
  type DeliveryClock,
  findStarterPaper,
  itemsOf,
  ownPaperFrom,
  parseEditionBundle,
  printOwnEdition,
  type StarterPaper,
  type Story,
} from "@slowpaper/core";

import { fixturePool } from "../edition/EditionFixture";
import { type FetchedJson, fetchForDelivery } from "../edition/EditionSource";
import { type EditionDependencies, openEdition, refreshSaved } from "../edition/OpenEdition";
import { openingPatience } from "../feeds/AskFeeds";
import { ownEditionSource, poolCutoff, poolSource } from "./OwnEdition";
import type { OwnPaperStore } from "./OwnPaperStore";

jest.mock("./OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));

const morningBrief = findStarterPaper("morning-brief") as StarterPaper;
/** 06:30 in London on 14 December 2026, served by the pool of 05Z. */
const delivery = Date.UTC(2026, 11, 14, 6, 30);
const london: DeliveryClock = { deliveryTime: "06:30", timezone: "Europe/London" };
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

/** For a Paper without feeds: asking for one fails the test. */
const noFeeds = {
  ask: async () => {
    throw new Error("No feed in this Paper");
  },
  patience: openingPatience,
  memory: { read: async () => null, write: async () => undefined },
  now: () => delivery,
};
const nothingKept = { read: async () => null, write: async () => undefined };

function storeHolding(paper: typeof fixtureCopy | null): OwnPaperStore {
  return {
    current: () => (paper === null ? null : { from: "morning-brief", paper }),
    edit: async () => {
      throw new Error("not in this test");
    },
    start: async () => undefined,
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
      storesOf: (paperId: string) => ({
        store: { read: async () => (paperId === "yours" ? saved : null), write: async () => undefined },
        earlierStore: nothingKept,
      }),
      feeds: noFeeds,
      renewSiteLists: jest.fn(),
      readerClock: () => london,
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
    expect(notes[0]).toMatch(/^Printed your paper for 2026-12-1\d in 4 ms: \d+ stories from 23\.$/);
  });

  it("hands on what the pool calls the lists of suggested sites, so they can be renewed beside it", async () => {
    const { deps } = dependencies({ kind: "fetched", json: { ...fixturePool(), siteLists: "1f2e" } });
    await ownEditionSource(deps)(delivery);
    expect(deps.renewSiteLists.mock.calls).toEqual([["1f2e"]]);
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
      earlierStore: nothingKept,
      fetchEdition: ownEditionSource({ ...deps, storesOf: () => ({ store, earlierStore: nothingKept }), fetchPool }),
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
    const onePlace = (section: { id: string; name: string; budget: number }) => ({ ...section, budget: 1 });
    /** The pool's stories as first seen just before a day's paper, except those named. */
    const seenOn =
      (day: number, except: string[]) =>
      (story: Story): Story =>
        except.includes(story.key)
          ? story
          : {
              ...story,
              articles: story.articles.map((article) => ({
                ...article,
                firstSeenAt: pool.cutoff + day * dayMs - 60_000,
              })),
            };

    /** When and where the reader opens a Paper, and the cutoff of the hour the server gives them. */
    type Opening = { now: number; clock: DeliveryClock; cutoff: number };
    const morningOf = (day: number): Opening => ({
      now: delivery + day * dayMs,
      clock: london,
      cutoff: pool.cutoff + day * dayMs,
    });

    type Printed = { stories: string[]; filled: string[] };

    /** A phone with its files, on which the reader opens a Paper on the morning of a day. */
    function phone(files: Map<string, string> = new Map()) {
      const notes: string[] = [];
      let refuses = "";
      let unreadable = "";
      const file = (name: string) => ({
        read: async () => {
          if (name === unreadable) {
            throw new Error("The file is damaged");
          }
          return files.get(name) ?? null;
        },
        write: async (text: string) => {
          if (name === refuses) {
            throw new Error("The phone is full");
          }
          files.set(name, text);
        },
      });
      const storesOf = (paperId: string) => ({ store: file(paperId), earlierStore: file(`${paperId}-earlier`) });
      const open = async (
        paperId: string,
        { now, clock }: Opening,
        fetchEdition: EditionDependencies["fetchEdition"],
      ) => {
        const { state } = await openEdition({
          ...storesOf(paperId),
          fetchEdition,
          now,
          clock,
          log: (message) => notes.push(message),
          note: (message) => notes.push(message),
          textsStore: nothingKept,
          fetchTexts: async () => ({ kind: "failed", reason: "no texts in this test" }),
          prefetch: async () => true,
        });
        if (state.kind !== "ready") {
          throw new Error(state.kind);
        }
        const items = itemsOf(state.bundle.edition);
        const isFilled = (item: (typeof items)[number]) => item.reasons.some((reason) => reason.kind === "filled");
        return {
          stories: items.map((item) => item.storyKey),
          filled: items.filter(isFilled).map((item) => item.storyKey),
        };
      };
      return {
        files,
        notes,
        refuseToWrite: (name: string) => {
          refuses = name;
        },
        damage: (name: string) => {
          unreadable = name;
        },
        openOwn: (when: number | Opening, stories = pool.stories): Promise<Printed> => {
          const opening = typeof when === "number" ? morningOf(when) : when;
          const { deps } = dependencies({ kind: "fetched", json: { ...pool, cutoff: opening.cutoff, stories } });
          const note = (message: string) => notes.push(message);
          const readerClock = () => opening.clock;
          return open("yours", opening, ownEditionSource({ ...deps, storesOf, readerClock, note }));
        },
        /** The Starter Paper as the server prints it, here from the same feeds with fewer places. */
        openStarter: (when: number | Opening, stories = pool.stories): Promise<Printed> => {
          const opening = typeof when === "number" ? morningOf(when) : when;
          const paper = { ...fixtureCopy, id: "morning-brief", sections: fixtureCopy.sections.map(onePlace) };
          const json = printOwnEdition(paper, { ...pool, cutoff: opening.cutoff, stories }, null);
          return open("morning-brief", opening, async () => ({ kind: "fetched", json }));
        },
      };
    }

    it("fills tomorrow's paper with what today's had no room for, and never with what the last three printed", async () => {
      const { openOwn } = phone();
      const printed = new Set((await openOwn(0)).stories);
      for (const day of [1, 2]) {
        const { stories, filled } = await openOwn(day);
        expect(filled).toEqual(stories);
        expect(stories.filter((story) => printed.has(story))).toEqual([]);
        stories.forEach((story) => printed.add(story));
      }
      expect(printed.size).toBeGreaterThan(0);
    });

    it("keeps the three Editions before the saved one, newest first", async () => {
      const { files, openOwn } = phone();
      for (const day of [0, 1, 2, 3, 4]) {
        await openOwn(day, []);
      }
      const kept = JSON.parse(files.get("yours-earlier") ?? "[]") as { edition: { cutoff: number } }[];
      expect(kept.map((entry) => (entry.edition.cutoff - pool.cutoff) / dayMs)).toEqual([3, 2, 1]);
    });

    it("fills the first own paper with nothing its Starter Paper printed on earlier mornings, but keeps today's", async () => {
      const { openStarter, openOwn } = phone();
      const yesterday = (await openStarter(0)).stories;
      const today = (await openStarter(1, pool.stories.map(seenOn(1, yesterday)))).stories;
      expect(yesterday.length).toBeGreaterThan(0);
      expect(today.length).toBeGreaterThan(0);

      const first = (await openOwn(1, pool.stories.map(seenOn(1, yesterday)))).stories;
      expect(first.filter((story) => yesterday.includes(story))).toEqual([]);
      expect(first).toEqual(expect.arrayContaining(today));
    });

    it("fills a first own paper printed a morning after the last Starter Paper with nothing that one printed", async () => {
      const { openStarter, openOwn } = phone();
      const yesterday = (await openStarter(0)).stories;
      expect(yesterday.length).toBeGreaterThan(0);

      const { stories } = await openOwn(1);
      expect(stories.length).toBeGreaterThan(0);
      expect(stories.filter((story) => yesterday.includes(story))).toEqual([]);
    });

    /** Opened a minute after a delivery, with the pool cut off 22 minutes before it. */
    const openingAt = (deliveredAt: string, clock: DeliveryClock): Opening => ({
      now: Date.parse(deliveredAt) + 60_000,
      clock,
      cutoff: Date.parse(deliveredAt) - 22 * 60_000,
    });
    const inZone = (deliveryTime: string, timezone: string): DeliveryClock => ({ deliveryTime, timezone });

    it.each([
      [
        "the reader landed in Tokyo",
        openingAt("2026-12-14T06:30:00Z", london),
        openingAt("2026-12-14T21:30:00Z", inZone("06:30", "Asia/Tokyo")),
      ],
      [
        "the reader went from London to Amsterdam, with delivery just after midnight",
        openingAt("2026-12-14T00:30:00Z", inZone("00:30", "Europe/London")),
        openingAt("2026-12-14T23:30:00Z", inZone("00:30", "Europe/Amsterdam")),
      ],
    ])("doesn't repeat the last Starter Paper in the first own one when %s", async (_, starter, own) => {
      const { openStarter, openOwn } = phone();
      const read = (await openStarter(starter)).stories;
      expect(read.length).toBeGreaterThan(0);
      expect((await openOwn(own)).stories.filter((story) => read.includes(story))).toEqual([]);
    });

    it.each([
      [
        "an evening reader is now in New York",
        openingAt("2026-12-14T21:00:00Z", inZone("22:00", "Europe/Amsterdam")),
        openingAt("2026-12-15T03:00:00Z", inZone("22:00", "America/New_York")),
      ],
      ["the server printed nothing for a day", morningOf(0), { ...morningOf(1), cutoff: pool.cutoff }],
    ])("keeps the stories of the Starter Paper on screen in the first own one when %s", async (_, starter, own) => {
      const { openStarter, openOwn } = phone();
      const onScreen = (await openStarter(starter)).stories;
      expect(onScreen.length).toBeGreaterThan(0);
      expect((await openOwn(own)).stories).toEqual(expect.arrayContaining(onScreen));
    });

    it("doesn't repeat an earlier Starter Paper after the reader moved their delivery time to the evening", async () => {
      const { openStarter, openOwn } = phone();
      const read = (await openStarter(0)).stories;
      await openStarter(1, pool.stories.map(seenOn(1, read)));
      const evening = { ...openingAt("2026-12-14T20:00:00Z", inZone("20:00", "Europe/London")), now: morningOf(1).now };
      expect((await openOwn(evening)).stories.filter((story) => read.includes(story))).toEqual([]);
    });

    it("fills the second own paper with nothing the reader read in the Starter Paper before the first", async () => {
      const { openStarter, openOwn } = phone();
      const read = [...(await openStarter(0)).stories];
      const onlyOther = pool.stories.filter((story) => !read.includes(story.key));
      await openOwn(0, onlyOther);
      const { stories } = await openOwn(1);
      expect(stories.filter((story) => read.includes(story))).toEqual([]);
    });

    it("prints what the Starter Paper brought since the reader's last own paper", async () => {
      const { openStarter, openOwn } = phone();
      await openOwn(0, []);
      const fresh = pool.stories.map(seenOn(1, []));
      const read = (await openStarter(1, fresh)).stories;
      expect(read.length).toBeGreaterThan(0);
      expect((await openOwn(2, fresh)).stories).toEqual(expect.arrayContaining(read));
    });

    it("fills the next own paper with nothing older that the Starter Paper brought since the last one", async () => {
      const { openStarter, openOwn } = phone();
      await openOwn(0, []);
      const read = (await openStarter(1)).stories;
      expect(read.length).toBeGreaterThan(0);
      const { stories } = await openOwn(2);
      expect(stories.length).toBeGreaterThan(0);
      expect(stories.filter((story) => read.includes(story))).toEqual([]);
    });

    it("doesn't repeat what the Starter Paper filled a place with, also when the own paper has printed four", async () => {
      const { openStarter, openOwn } = phone();
      for (const day of [-3, -2, -1, 0]) {
        await openOwn(day, []);
      }
      const read = (await openStarter(1)).stories;
      expect(read.length).toBeGreaterThan(0);
      const { stories } = await openOwn(2);
      expect(stories.length).toBeGreaterThan(0);
      expect(stories.filter((story) => read.includes(story))).toEqual([]);
    });

    it("prints all the same when the Starter Paper's saved Edition cannot be read, and says so", async () => {
      const { notes, damage, openOwn } = phone();
      damage("morning-brief");
      expect((await openOwn(0)).stories.length).toBeGreaterThan(0);
      expect(notes[0]).toBe("A saved paper could not be read, and doesn't count");
    });

    it.each([
      ["is not JSON", "{"],
      ["is not a list", "{}"],
      ["holds something that is not an Edition", "[3]"],
    ])("prints as if there were no earlier Editions when their file %s, and says so", async (_, earlier) => {
      const { notes, openOwn } = phone(new Map([["yours-earlier", earlier]]));
      expect((await openOwn(0)).stories.length).toBeGreaterThan(0);
      expect(notes[0]).toBe("Earlier papers could not be read, and don't count");
    });

    it("prints all the same when the phone cannot keep the last Edition", async () => {
      const { notes, openOwn, refuseToWrite } = phone();
      await openOwn(0);
      refuseToWrite("yours-earlier");
      expect((await openOwn(1)).stories.length).toBeGreaterThan(0);
      expect(notes).toContain("The last paper could not be kept for later ones");
    });

    it("keeps an Edition once when saving the one after it failed at first", async () => {
      const { files, openOwn, refuseToWrite } = phone();
      await openOwn(0, []);
      refuseToWrite("yours");
      await openOwn(1, []);
      refuseToWrite("");
      await openOwn(1, []);
      expect(JSON.parse(files.get("yours-earlier") ?? "[]")).toHaveLength(1);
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
