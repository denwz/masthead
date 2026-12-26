import { afterEach, describe, expect, it, jest } from "@jest/globals";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import {
  type DeliveryClock,
  type EditionBundle,
  hourStart,
  parseEditionBundle,
  printShelf,
  readerHour,
  type ShelfFrontPage,
  shelfFrontPage,
  starterPapers,
} from "@slowpaper/core";

import { editionCutoff, type FetchedJson, fetchForDelivery } from "../edition/EditionSource";
import { type EditionDependencies, openEdition } from "../edition/OpenEdition";
import { openShelf, type ShelfDependencies, shelfTimeoutMs } from "./OpenShelf";

function fixtureBundle(): EditionBundle {
  const parsed = parseEditionBundle(fixture);
  if (!parsed.ok) {
    throw new Error(parsed.reason);
  }
  return parsed.bundle;
}

const london: DeliveryClock = { deliveryTime: "06:30", timezone: "Europe/London" };
const paperIds = starterPapers.map((paper) => paper.id);
const offline: FetchedJson = { kind: "offline", cause: new TypeError("Network request failed") };

function headlineOf(paperId: string, hour: string): string {
  return `${paperId} at ${hour}`;
}

/** The Edition a Paper's hourly run would publish: cut off nine minutes into the hour, its lead named after both. */
function hourly(paperId: string, hour: string): EditionBundle {
  const bundle = structuredClone(fixtureBundle());
  const cutoff = hourStart(hour) + 9 * 60_000;
  const [lead] = bundle.edition.frontPage;
  if (lead === undefined) {
    throw new Error("The fixture has no lead");
  }
  lead.article.title = headlineOf(paperId, hour);
  return {
    ...bundle,
    paper: { ...bundle.paper, id: paperId },
    edition: { ...bundle.edition, paperId, cutoff },
  };
}

function quiet(bundle: EditionBundle): EditionBundle {
  return {
    ...bundle,
    sources: {},
    edition: {
      ...bundle.edition,
      frontPage: [],
      sections: bundle.edition.sections.map((section) => ({ ...section, items: [] })),
      storyCount: 0,
    },
  };
}

type World = {
  now: number;
  clock?: DeliveryClock;
  /** What the server answers for a Paper's hour; every hour up to now is published otherwise. */
  answer?: (paperId: string, hour: string) => EditionBundle | "missing" | "silent" | "offline" | undefined;
  /** What is on the phone already, by Paper. */
  saved?: Map<string, string>;
  shelf?: FetchedJson;
  hasNetwork?: boolean;
};

/** A phone and a server: the shelf and a tap both go through the app's own way of finding an Edition. */
function phone({ now, clock = london, answer, saved = new Map(), shelf, hasNetwork = true }: World) {
  const requests: string[] = [];
  const newest = readerHour(now + 60 * 60 * 1000);
  const log = jest.fn();
  const note = jest.fn();

  async function serve(url: string): Promise<Response> {
    requests.push(url);
    const [, paperId, file] = /papers\/([^/]+)\/(?:hours\/)?([^/]+?)Z?\.json$/.exec(url) ?? [];
    if (paperId === undefined || file === undefined) {
      throw new Error(`Not an Edition's address: ${url}`);
    }
    const hour = file === "latest" ? newest : file;
    const given = answer?.(paperId, hour) ?? (hour > newest ? "missing" : hourly(paperId, hour));
    if (given === "silent") {
      return new Promise<Response>(() => undefined);
    }
    if (given === "offline") {
      throw new TypeError("Network request failed");
    }
    return given === "missing" ? new Response("", { status: 404 }) : Response.json(given);
  }

  const editionOf = (paperId: string): EditionDependencies => ({
    store: {
      read: async () => saved.get(paperId) ?? null,
      write: async (json) => {
        saved.set(paperId, json);
      },
    },
    fetchEdition: (delivery) =>
      fetchForDelivery("https://cdn.example", paperId, delivery, editionCutoff, serve, async () => hasNetwork),
    now,
    clock,
    log,
    note,
    earlierStore: { read: async () => null, write: async () => undefined },
    textsStore: { read: async () => null, write: async () => undefined },
    fetchTexts: async () => ({ kind: "failed", reason: "no texts in this test" }),
    prefetch: async () => true,
  });
  const fetchShelf = jest.fn(async (): Promise<FetchedJson> => shelf ?? { kind: "failed", reason: "answered 503" });
  const dependencies: ShelfDependencies = {
    editionOf,
    shown: () => null,
    fetchShelf,
    delivery: () => 0,
    hasNetwork: async () => hasNetwork,
    log,
    note,
  };
  return { dependencies, editionOf, requests, saved, fetchShelf, log, note };
}

/** The front page of the Edition a tap opens. */
async function tapped(dependencies: EditionDependencies): Promise<ShelfFrontPage | null> {
  const { state } = await openEdition(dependencies);
  if (state.kind !== "ready") {
    throw new Error(`The tap opened no Edition: ${state.kind}`);
  }
  return shelfFrontPage(state.bundle);
}

function publishedShelf(page: EditionBundle): FetchedJson {
  return { kind: "fetched", json: printShelf(starterPapers, new Map([[page.paper.id, page]]), null) };
}

afterEach(() => {
  jest.useRealTimers();
});

describe("the shelf and the paper a tap opens", () => {
  // Each is 06:35, 14:00 and 05:00 the next morning where the reader is, on and after 24 December 2026.
  const zones = [
    { timezone: "Europe/London", offset: 0, hour: "2026-12-24T05" },
    { timezone: "America/New_York", offset: -5, hour: "2026-12-24T10" },
    { timezone: "Australia/Sydney", offset: 11, hour: "2026-12-23T18" },
  ];
  for (const { timezone, offset, hour } of zones) {
    for (const [time, day, hours, minutes] of [
      ["06:35", 24, 6, 35],
      ["14:00", 24, 14, 0],
      ["05:00 the next morning", 25, 5, 0],
    ] as const) {
      it(`have the same main story and date in ${timezone} at ${time}`, async () => {
        const now = Date.UTC(2026, 11, day, hours - offset, minutes);
        const clock = { deliveryTime: "06:30", timezone };
        const { dependencies } = phone({ now, clock });
        const { frontPages, offline: isOffline } = await openShelf(starterPapers, dependencies, null);
        expect(isOffline).toBe(false);
        for (const paperId of paperIds) {
          const page = frontPages.get(paperId);
          expect(page).toMatchObject({ date: "2026-12-24", lead: { headline: headlineOf(paperId, hour) } });
          // A phone with nothing saved, as on the web, opens the same paper as one that saved it from the shelf.
          expect(await tapped(phone({ now, clock }).editionOf(paperId))).toEqual(page);
          expect(await tapped(dependencies.editionOf(paperId))).toEqual(page);
        }
      });
    }
  }

  it("come from the same earlier hour when one Paper's hour was missed", async () => {
    const { dependencies } = phone({
      now: Date.UTC(2026, 11, 24, 14, 0),
      answer: (paperId, hour) =>
        paperId === "world-desk" && (hour === "2026-12-24T05" || hour === "2026-12-24T04") ? "missing" : undefined,
    });
    const { frontPages } = await openShelf(starterPapers, dependencies, null);
    expect(frontPages.get("world-desk")?.lead.headline).toBe(headlineOf("world-desk", "2026-12-24T03"));
    expect(frontPages.get("morning-brief")?.lead.headline).toBe(headlineOf("morning-brief", "2026-12-24T05"));
    expect(await tapped(dependencies.editionOf("world-desk"))).toEqual(frontPages.get("world-desk"));
  });

  it("keep this morning's Edition after a new delivery time or a trip", async () => {
    const now = Date.UTC(2026, 11, 24, 14, 0);
    const morning = phone({ now });
    await openShelf(starterPapers, morning.dependencies, null);
    for (const clock of [
      { deliveryTime: "12:00", timezone: "Europe/London" },
      { deliveryTime: "06:30", timezone: "America/New_York" },
    ]) {
      const later = phone({ now, clock, saved: morning.saved });
      const { frontPages } = await openShelf(starterPapers, later.dependencies, null);
      expect(frontPages.get("culture-review")?.lead.headline).toBe(headlineOf("culture-review", "2026-12-24T05"));
      expect(await tapped(later.editionOf("culture-review"))).toEqual(frontPages.get("culture-review"));
    }
  });
});

describe("openShelf", () => {
  const afternoon = Date.UTC(2026, 11, 24, 14, 0);

  it("asks for nothing once every Paper is saved for today, offline too", async () => {
    const first = phone({ now: afternoon });
    const { frontPages } = await openShelf(starterPapers, first.dependencies, null);
    const again = phone({ now: afternoon, saved: first.saved, answer: () => "offline", hasNetwork: false });
    expect(await openShelf(starterPapers, again.dependencies, null)).toEqual({ frontPages, offline: false });
    expect(again.requests).toEqual([]);
    expect(again.fetchShelf).not.toHaveBeenCalled();
  });

  it("keeps the Edition under the shelf for the Paper being read, also when the next one has arrived", async () => {
    const { dependencies, requests } = phone({ now: afternoon });
    const shown = { ...hourly("world-desk", "2026-12-23T05"), date: "2026-12-23" };
    const { frontPages } = await openShelf(starterPapers, dependencies, shown);
    expect(frontPages.get("world-desk")).toEqual(shelfFrontPage(shown));
    expect(frontPages.get("morning-brief")?.date).toBe("2026-12-24");
    expect(requests.some((url) => url.includes("world-desk"))).toBe(false);
  });

  it("says it is offline, with yesterday's saved papers and descriptions, without a network", async () => {
    const yesterday = { ...hourly("morning-brief", "2026-12-23T05"), date: "2026-12-23" };
    const { dependencies } = phone({
      now: afternoon,
      answer: () => "offline",
      hasNetwork: false,
      saved: new Map([["morning-brief", JSON.stringify(yesterday)]]),
    });
    const opened = await openShelf(starterPapers, dependencies, null);
    expect(opened.offline).toBe(true);
    expect(opened.frontPages.get("morning-brief")).toEqual(shelfFrontPage(yesterday));
    expect(opened.frontPages.get("culture-review")).toBeNull();
  });

  it("does not say it is offline when a Paper has not arrived on a phone with a network", async () => {
    const { dependencies } = phone({ now: afternoon });
    const editionOf = (paperId: string): EditionDependencies => ({
      ...dependencies.editionOf(paperId),
      fetchEdition: async () => offline,
    });
    expect((await openShelf(starterPapers, { ...dependencies, editionOf }, null)).offline).toBe(false);
  });

  it("shows a Paper whose Edition fails by name, and logs why", async () => {
    const { dependencies, log } = phone({
      now: afternoon,
      answer: (paperId) => (paperId === "world-desk" ? "missing" : undefined),
    });
    const { frontPages, offline: isOffline } = await openShelf(starterPapers, dependencies, null);
    expect(isOffline).toBe(false);
    expect(paperIds.filter((paperId) => frontPages.get(paperId) === null)).toEqual(["world-desk"]);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("papers/world-desk/latest.json answered 404"));
  });

  it("shows the Papers that arrived within two seconds, and the silent one by name", async () => {
    jest.useFakeTimers();
    const { dependencies } = phone({
      now: afternoon,
      answer: (paperId) => (paperId === "technology-ledger" ? "silent" : undefined),
    });
    const opening = openShelf(starterPapers, dependencies, null);
    let opened = false;
    opening.then(() => {
      opened = true;
    });
    await jest.advanceTimersByTimeAsync(shelfTimeoutMs - 1);
    expect(opened).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    const { frontPages } = await opening;
    expect(paperIds.filter((paperId) => frontPages.get(paperId) === null)).toEqual(["technology-ledger"]);
  });

  describe("with a quiet Paper", () => {
    const sunday = Date.UTC(2026, 11, 27, 14, 0);
    const quietReview = (paperId: string, hour: string) =>
      paperId === "culture-review" ? quiet(hourly(paperId, hour)) : undefined;

    it("shows its last front page from an earlier day, with that date", async () => {
      const { dependencies, fetchShelf } = phone({
        now: sunday,
        answer: quietReview,
        shelf: publishedShelf(hourly("culture-review", "2026-12-26T14")),
      });
      const page = (await openShelf(starterPapers, dependencies, null)).frontPages.get("culture-review");
      expect(page).toMatchObject({
        date: "2026-12-26",
        lead: { headline: headlineOf("culture-review", "2026-12-26T14") },
      });
      expect(fetchShelf).toHaveBeenCalledTimes(1);
    });

    it("shows its description when the last front page is today's or newer than its Edition", async () => {
      for (const hour of ["2026-12-27T03", "2026-12-27T13"]) {
        const { dependencies } = phone({
          now: sunday,
          answer: quietReview,
          shelf: publishedShelf(hourly("culture-review", hour)),
        });
        expect((await openShelf(starterPapers, dependencies, null)).frontPages.get("culture-review")).toBeNull();
      }
    });

    it("shows its description when the published shelf has no page for it, or none with a cutoff", async () => {
      const page = shelfFrontPage(hourly("culture-review", "2026-12-26T14"));
      const undatable = { version: 1, entries: [{ paperId: "culture-review", name: "", frontPage: page }] };
      for (const json of [
        printShelf(starterPapers, new Map(), null),
        { version: 1, entries: [] },
        { ...undatable, entries: [{ ...undatable.entries[0], frontPage: { ...page, cutoff: undefined } }] },
      ]) {
        const { dependencies } = phone({ now: sunday, answer: quietReview, shelf: { kind: "fetched", json } });
        expect((await openShelf(starterPapers, dependencies, null)).frontPages.get("culture-review")).toBeNull();
      }
    });

    it("shows its description, and records why, when the published shelf cannot be used", async () => {
      for (const [shelf, message] of [
        [{ kind: "failed", reason: "answered 503" }, "The shelf could not be fetched: answered 503"],
        [{ kind: "fetched", json: { version: 9 } }, "The shelf is unusable: shelf.version 9 is not 1"],
      ] as const) {
        const { dependencies, log } = phone({ now: sunday, answer: quietReview, shelf });
        expect((await openShelf(starterPapers, dependencies, null)).frontPages.get("culture-review")).toBeNull();
        expect(log).toHaveBeenCalledWith(message);
      }
      const { dependencies, note } = phone({ now: sunday, answer: quietReview, shelf: offline });
      expect((await openShelf(starterPapers, dependencies, null)).frontPages.get("culture-review")).toBeNull();
      expect(note).toHaveBeenCalledWith("The shelf could not be fetched: offline", expect.any(TypeError));
    });

    it("asks for the published shelf once, however many Papers are quiet", async () => {
      const { dependencies, fetchShelf } = phone({ now: sunday, answer: (id, hour) => quiet(hourly(id, hour)) });
      await openShelf(starterPapers, dependencies, null);
      expect(fetchShelf).toHaveBeenCalledTimes(1);
    });
  });
});
