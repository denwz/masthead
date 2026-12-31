import { describe, expect, it, jest } from "@jest/globals";
import { type EditionBundle, type EditionItem, parseEditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";

import { editionCutoff, type FetchedJson, fetchForDelivery } from "./EditionSource";
import { downloadEdition, type EditionDependencies, openEdition, printPaperNow, refreshSaved } from "./OpenEdition";

const parsed = parseEditionBundle(fixture);
if (!parsed.ok) {
  throw new Error(parsed.reason);
}
const today: EditionBundle = parsed.bundle;
const yesterday: EditionBundle = {
  ...today,
  date: "2026-12-13",
  edition: { ...today.edition, cutoff: today.edition.cutoff - 86_400_000, nextDelivery: Date.UTC(2026, 11, 14, 6, 30) },
};
/** 06:30 in London on 14 December 2026: today's delivery time. */
const duringToday = Date.UTC(2026, 11, 14, 6, 30);
const london = { deliveryTime: "06:30", timezone: "Europe/London" };

function dependencies(saved: EditionBundle | string | null, fetched: FetchedJson) {
  const written: string[] = [];
  const logged: string[] = [];
  const noted: string[] = [];
  const asked: number[] = [];
  const deps: EditionDependencies = {
    store: {
      read: async () => (saved === null || typeof saved === "string" ? saved : JSON.stringify(saved)),
      write: async (json) => {
        written.push(json);
      },
    },
    fetchEdition: async (delivery) => {
      asked.push(delivery);
      return fetched;
    },
    now: duringToday,
    clock: london,
    log: (message) => {
      logged.push(message);
    },
    note: (message) => {
      noted.push(message);
    },
    earlierStore: { read: async () => null, write: async () => undefined },
    textsStore: { read: async () => null, write: async () => undefined },
    fetchTexts: async () => ({ kind: "failed", reason: "no texts in this test" }),
    prefetch: async () => true,
  };
  return { deps, written, logged, noted, asked };
}

const offline: FetchedJson = { kind: "offline", cause: new TypeError("Network request failed") };
const failed: FetchedJson = { kind: "failed", reason: "http://localhost:8090/edition.json answered 503" };
const fetchedToday: FetchedJson = { kind: "fetched", json: fixture };

describe("openEdition", () => {
  it("fetches today's Edition, shows it and saves it for offline", async () => {
    const { deps, written } = dependencies(null, fetchedToday);
    const opened = await openEdition(deps);
    expect(opened).toEqual({ state: { kind: "ready", bundle: today, notice: null }, refreshAfter: null });
    expect(written).toHaveLength(1);
    expect(parseEditionBundle(JSON.parse(written[0] as string))).toEqual({
      ok: true,
      bundle: today,
      unknownReasons: [],
    });
  });

  it("shows an Edition with reasons this app does not read, leaving them out and noting their kinds once", async () => {
    const newer = structuredClone(fixture) as { edition: { frontPage: { reasons: unknown[] }[] } };
    newer.edition.frontPage[0]?.reasons.push({ kind: "followed" });
    newer.edition.frontPage[1]?.reasons.push({ kind: "followed" });
    const { deps, noted } = dependencies(null, { kind: "fetched", json: newer });
    const opened = await openEdition(deps);
    expect(opened.state).toEqual({ kind: "ready", bundle: today, notice: null });
    expect(noted).toEqual(["Today's Edition has reasons this app leaves out: followed"]);
  });

  it("shows a saved Edition that is still today's at once, and refreshes behind it", async () => {
    const fetchEdition = jest.fn(async () => fetchedToday);
    const { deps } = dependencies(today, fetchedToday);
    const opened = await openEdition({ ...deps, fetchEdition });
    expect(opened).toEqual({ state: { kind: "ready", bundle: today, notice: null }, refreshAfter: today });
    expect(fetchEdition).not.toHaveBeenCalled();
  });

  it("shows yesterday's saved Edition with the offline line when there is no network", async () => {
    const { deps } = dependencies(yesterday, offline);
    expect((await openEdition(deps)).state).toEqual({ kind: "ready", bundle: yesterday, notice: "offlineOlder" });
  });

  it("says today's paper has not arrived when offline with nothing saved", async () => {
    const { deps, logged, noted } = dependencies(null, offline);
    expect((await openEdition(deps)).state).toEqual({ kind: "notArrived", delivery: Date.UTC(2026, 11, 14, 6, 30) });
    expect(noted).toEqual(["Today's Edition could not be fetched: offline"]);
    expect(logged).toEqual([]);
  });

  it("jams the presses when the server fails and nothing is saved, and logs why", async () => {
    const { deps, logged } = dependencies(null, failed);
    expect((await openEdition(deps)).state).toEqual({ kind: "error", delivery: Date.UTC(2026, 11, 14, 6, 30) });
    expect(logged).toEqual(["Today's Edition could not be fetched: http://localhost:8090/edition.json answered 503"]);
  });

  it("jams the presses on a bundle it cannot read, and logs the reason", async () => {
    const { deps, logged } = dependencies(null, { kind: "fetched", json: { version: 9 } });
    expect((await openEdition(deps)).state).toEqual({ kind: "error", delivery: Date.UTC(2026, 11, 14, 6, 30) });
    expect(logged).toEqual(["Today's Edition is unusable: bundle.version 9 is not a version this app reads"]);
  });

  it("shows the saved Edition, marked late, rather than an error when the server fails", async () => {
    const { deps } = dependencies(yesterday, failed);
    expect((await openEdition(deps)).state).toEqual({ kind: "ready", bundle: yesterday, notice: "late" });
  });

  it("marks yesterday's Edition late when the server still has it after the delivery time", async () => {
    const { deps, written } = dependencies(null, { kind: "fetched", json: yesterday });
    expect((await openEdition(deps)).state).toEqual({ kind: "ready", bundle: yesterday, notice: "late" });
    expect(written).toHaveLength(1);
  });

  it("keeps a newer saved Edition when a cache still serves an older one", async () => {
    const afterToday = today.edition.nextDelivery + 3_600_000;
    const { deps, written } = dependencies(today, { kind: "fetched", json: yesterday });
    const opened = await openEdition({ ...deps, now: afterToday });
    expect(opened.state).toEqual({ kind: "ready", bundle: today, notice: "late" });
    expect(written).toHaveLength(0);
  });

  it("treats a saved Edition it cannot read as nothing saved, and logs why", async () => {
    for (const [saved, message] of [
      ["{not json", "The saved Edition is not JSON"],
      ['{"version":9}', "The saved Edition is unusable: bundle.version 9 is not a version this app reads"],
    ] as const) {
      const { deps, logged } = dependencies(saved, offline);
      expect((await openEdition(deps)).state).toEqual({ kind: "notArrived", delivery: Date.UTC(2026, 11, 14, 6, 30) });
      expect(logged[0]).toBe(message);
    }
  });

  it("goes on when the saved Edition cannot be read or written, and logs both", async () => {
    const { deps, logged } = dependencies(null, fetchedToday);
    const store = {
      read: async (): Promise<string | null> => {
        throw new Error("disk unavailable");
      },
      write: async (): Promise<void> => {
        throw new Error("disk full");
      },
    };
    expect((await openEdition({ ...deps, store })).state).toEqual({ kind: "ready", bundle: today, notice: null });
    expect(logged).toEqual([
      "The saved Edition could not be read",
      "The saved Edition could not be read",
      "Today's Edition could not be saved for offline reading",
    ]);
  });
});

describe("the reader's morning (spec 010)", () => {
  it("asks for the Edition of today's delivery once its time has passed", async () => {
    const { deps, asked } = dependencies(null, fetchedToday);
    await openEdition(deps);
    expect(asked).toEqual([Date.UTC(2026, 11, 14, 6, 30)]);
  });

  it("keeps yesterday's before today's delivery time, and fetches nothing", async () => {
    const before = { deliveryTime: "07:00", timezone: "Europe/London" };
    const { deps, asked } = dependencies(yesterday, fetchedToday);
    const opened = await openEdition({ ...deps, clock: before, now: Date.UTC(2026, 11, 14, 6, 45) });
    expect(opened.state.kind === "ready" && opened.state.bundle.date).toBe("2026-12-13");
    expect(asked).toEqual([]);
  });

  it("dates the Edition where the reader is, with their next delivery", async () => {
    const sydney = { deliveryTime: "06:30", timezone: "Australia/Sydney" };
    const { deps, written } = dependencies(null, fetchedToday);
    const opened = await openEdition({ ...deps, clock: sydney, now: Date.UTC(2026, 11, 14, 22, 0) });
    expect(opened.state.kind === "ready" && opened.state.bundle.date).toBe("2026-12-15");
    expect(opened.state.kind === "ready" && opened.state.bundle.paper.timezone).toBe("Australia/Sydney");
    expect(JSON.parse(written[0] as string).date).toBe("2026-12-15");
  });

  it("keeps the saved Edition after a new time or a trip, and brings the next at the new time where the phone is", async () => {
    const later = { deliveryTime: "07:15", timezone: "Europe/London" };
    const { deps } = dependencies(today, fetchedToday);
    const opened = await openEdition({ ...deps, clock: later });
    expect(opened.state).toEqual({
      kind: "ready",
      bundle: { ...today, edition: { ...today.edition, nextDelivery: Date.UTC(2026, 11, 15, 7, 15) } },
      notice: null,
    });

    const losAngeles = { deliveryTime: "06:30", timezone: "America/Los_Angeles" };
    const moved = await openEdition({ ...deps, clock: losAngeles, now: Date.UTC(2026, 11, 14, 22, 0) });
    expect(moved.state.kind === "ready" && moved.state.bundle.date).toBe("2026-12-14");
    expect(moved.state.kind === "ready" && moved.state.bundle.edition.nextDelivery).toBe(
      Date.UTC(2026, 11, 15, 14, 30),
    );
  });
});

/** The same day's paper built two hours later: what the server has for a later delivery time, or further west. */
const laterToday = { ...fixture, edition: { ...fixture.edition, cutoff: fixture.edition.cutoff + 2 * 3_600_000 } };

describe("one paper a day (spec 010, items 6 and 7)", () => {
  const changes = [
    ["a later delivery time", { deliveryTime: "08:30", timezone: "Europe/London" }, Date.UTC(2026, 11, 14, 9, 0)],
    ["a trip west", { deliveryTime: "06:30", timezone: "America/Los_Angeles" }, Date.UTC(2026, 11, 14, 20, 0)],
  ] as const;

  it.each(changes)("keeps today's paper on every open after %s", async (_change, clock, now) => {
    let saved = JSON.stringify(today);
    const { deps } = dependencies(null, { kind: "fetched", json: laterToday });
    const store = {
      read: async () => saved,
      write: async (json: string) => {
        saved = json;
      },
    };
    const after = { ...deps, store, clock, now };
    for (let open = 0; open < 3; open += 1) {
      const opened = await openEdition(after);
      expect(opened.state.kind === "ready" && opened.state.bundle.edition.cutoff).toBe(today.edition.cutoff);
      if (opened.refreshAfter !== null) {
        expect(await refreshSaved(after, opened.refreshAfter)).toEqual({ network: "online", saved: null });
      }
    }
  });

  it("keeps the paper of the day while the next one is late, even when the server has a later build of it", async () => {
    const clock = { deliveryTime: "08:30", timezone: "Europe/London" };
    const nextMorning = Date.UTC(2026, 11, 15, 9, 0);
    const { deps, written } = dependencies(today, { kind: "fetched", json: laterToday });
    const opened = await openEdition({ ...deps, clock, now: nextMorning });
    expect(opened.state.kind === "ready" && opened.state.notice).toBe("late");
    expect(opened.state.kind === "ready" && opened.state.bundle.edition.cutoff).toBe(today.edition.cutoff);
    expect(await downloadEdition({ ...deps, clock, now: nextMorning })).toEqual({ outcome: "unchanged" });
    expect(written).toEqual([]);
  });

  it("does not print the same paper again under the next day's date after an earlier delivery time", async () => {
    // Cut off at 05:30, it would be dated the 15th by a reader whose paper now comes at 05:00.
    const clock = { deliveryTime: "05:00", timezone: "Europe/London" };
    const { deps, written } = dependencies(today, fetchedToday);
    const now = Date.UTC(2026, 11, 15, 6, 0);
    const opened = await openEdition({ ...deps, clock, now });
    expect(opened.state.kind === "ready" && opened.state.bundle.date).toBe("2026-12-14");
    expect(opened.state.kind === "ready" && opened.state.notice).toBe("late");
    expect(written).toEqual([]);
  });
});

describe("a missed hour (spec 010, item 4)", () => {
  const hourMs = 3_600_000;
  const missedHour = Date.UTC(2026, 11, 14, 5);
  const latest = "latest.json";
  const hourFile = (start: number): string => `hours/${new Date(start).toISOString().slice(0, 13)}Z.json`;
  const builtIn = (start: number): EditionBundle => ({
    ...today,
    edition: { ...today.edition, cutoff: start + 9 * 60_000 },
  });

  /** A phone whose Editions come from these files, opened at `now` with `saved` on it. */
  function phone(files: Map<string, EditionBundle>, now: number, saved: EditionBundle | null) {
    const { deps } = dependencies(null, failed);
    let onPhone = saved === null ? null : JSON.stringify(saved);
    const answer = async (url: string): Promise<Response> => {
      const file = files.get(url.replace("https://cdn.example/papers/morning-brief/", ""));
      return file === undefined ? new Response("", { status: 404 }) : Response.json(file);
    };
    return {
      ...deps,
      now,
      store: {
        read: async () => onPhone,
        write: async (json: string) => {
          onPhone = json;
        },
      },
      fetchEdition: (delivery: number) =>
        fetchForDelivery("https://cdn.example", "morning-brief", delivery, editionCutoff, answer, async () => true),
    };
  }

  const opens = [
    ["a new reader at 08:30", Date.UTC(2026, 11, 14, 8, 30), null],
    ["a new reader at 20:00", Date.UTC(2026, 11, 14, 20), null],
    ["a reader with yesterday's paper at 08:30", Date.UTC(2026, 11, 14, 8, 30), yesterday],
    ["a reader with yesterday's paper at 20:00", Date.UTC(2026, 11, 14, 20), yesterday],
  ] as const;

  it.each(opens)("gives %s the newest of the six hours before, as today's paper", async (_reader, now, saved) => {
    for (let back = 1; back <= 6; back += 1) {
      const standIn = builtIn(missedHour - back * hourMs);
      const files = new Map([
        [latest, builtIn(now - hourMs)],
        [hourFile(missedHour - back * hourMs), standIn],
        [hourFile(missedHour - (back + 1) * hourMs), builtIn(missedHour - (back + 1) * hourMs)],
      ]);
      const { state } = await openEdition(phone(files, now, saved));
      expect(state).toMatchObject({ kind: "ready", notice: null, bundle: { date: "2026-12-14" } });
      expect(state.kind === "ready" && state.bundle.edition.cutoff).toBe(standIn.edition.cutoff);
    }
  });

  it("keeps yesterday's, marked late, or jams the presses for a new reader, when all seven are missing", async () => {
    const now = Date.UTC(2026, 11, 14, 8, 30);
    const files = new Map([
      [latest, builtIn(now - hourMs)],
      [hourFile(missedHour - 7 * hourMs), builtIn(missedHour - 7 * hourMs)],
    ]);
    expect((await openEdition(phone(files, now, yesterday))).state).toEqual({
      kind: "ready",
      bundle: yesterday,
      notice: "late",
    });
    expect((await openEdition(phone(files, now, null))).state).toMatchObject({ kind: "error" });
  });

  it("keeps the earlier paper for the day when the missing file is published after all", async () => {
    const now = Date.UTC(2026, 11, 14, 8, 30);
    const standIn = builtIn(missedHour - hourMs);
    const files = new Map([
      [latest, builtIn(now - hourMs)],
      [hourFile(missedHour - hourMs), standIn],
    ]);
    const reader = phone(files, now, yesterday);
    await openEdition(reader);
    files.set(hourFile(missedHour), builtIn(missedHour));
    for (let open = 0; open < 3; open += 1) {
      const { state, refreshAfter } = await openEdition(reader);
      expect(state.kind === "ready" && state.bundle.edition.cutoff).toBe(standIn.edition.cutoff);
      expect(refreshAfter).not.toBeNull();
      expect(await refreshSaved(reader, refreshAfter as EditionBundle)).toEqual({ network: "online", saved: null });
    }
  });
});

describe("papers on Mondays and Fridays (spec 021, step 3)", () => {
  const dayMs = 86_400_000;
  const clock = { ...london, days: [1, 5] as const };
  const cutOffOnDay = (days: number): EditionBundle => ({
    ...today,
    edition: { ...today.edition, cutoff: today.edition.cutoff + days * dayMs },
  });

  it("keep Monday's paper until Friday's, and ask for that one", async () => {
    const wednesday = dependencies(today, failed);
    expect((await openEdition({ ...wednesday.deps, clock, now: duringToday + 2 * dayMs })).state).toMatchObject({
      kind: "ready",
      notice: null,
      bundle: { date: "2026-12-14", edition: { nextDelivery: duringToday + 4 * dayMs } },
    });
    expect(wednesday.asked).toEqual([]);

    const friday = dependencies(today, { kind: "fetched", json: cutOffOnDay(4) });
    expect((await openEdition({ ...friday.deps, clock, now: duringToday + 4 * dayMs })).state).toMatchObject({
      kind: "ready",
      notice: null,
      bundle: { date: "2026-12-18" },
    });
    expect(friday.asked).toEqual([duringToday + 4 * dayMs]);
  });

  it("print the newest for a reader who comes back when Monday's is gone, and Friday's still comes", async () => {
    const { deps, asked } = dependencies(null, { kind: "fetched", json: cutOffOnDay(3) });
    expect((await openEdition({ ...deps, clock, now: duringToday + 3 * dayMs })).state).toMatchObject({
      kind: "ready",
      notice: null,
      bundle: { date: "2026-12-17", edition: { nextDelivery: duringToday + 4 * dayMs } },
    });
    expect(asked).toEqual([duringToday]);
  });

  it("don't change for the newest once the reader has theirs", async () => {
    const { deps, written } = dependencies(today, { kind: "fetched", json: cutOffOnDay(3) });
    const reader = { ...deps, clock, now: duringToday + 3 * dayMs };
    expect(await refreshSaved(reader, today)).toEqual({ network: "online", saved: null });
    expect(written).toEqual([]);
  });
});

describe("printPaperNow (spec 021, step 3)", () => {
  const noon = Date.UTC(2026, 11, 14, 12, 0);
  const since = (firstSeenAt: number): EditionBundle => {
    const seen = (item: EditionItem): EditionItem => ({ ...item, article: { ...item.article, firstSeenAt } });
    const { frontPage, sections } = today.edition;
    return {
      ...today,
      edition: {
        ...today.edition,
        cutoff: noon - 55 * 60_000,
        frontPage: frontPage.map(seen),
        sections: sections.map((section) => ({ ...section, items: section.items.map(seen) })),
      },
    };
  };
  const printing = (json: EditionBundle) => {
    const phone = dependencies(today, failed);
    const fetchNow = async (): Promise<FetchedJson> => ({ kind: "fetched", json });
    return { ...phone, deps: { ...phone.deps, now: noon, fetchNow } };
  };

  it("saves the new paper in the place of the one on screen, and tomorrow's still comes", async () => {
    const { deps, written } = printing(since(noon - 3_600_000));
    expect(await printPaperNow(deps, today, false)).toMatchObject({
      outcome: "printed",
      bundle: { date: "2026-12-14" },
    });
    expect(JSON.parse(written[0] as string)).toMatchObject({
      date: "2026-12-14",
      printedAt: noon,
      edition: { cutoff: noon - 55 * 60_000, nextDelivery: Date.UTC(2026, 11, 15, 6, 30) },
    });
  });

  it("prints nothing without a story that came since, unless a parked page waits", async () => {
    const { deps, written } = printing(since(today.edition.cutoff));
    expect(await printPaperNow(deps, today, false)).toEqual({ outcome: "nothingNew" });
    expect(written).toEqual([]);
    expect(await printPaperNow(deps, today, true)).toMatchObject({ outcome: "printed" });
  });

  it("prints nothing from the stories of the paper on screen", async () => {
    const { deps } = printing(today);
    expect(await printPaperNow(deps, today, true)).toEqual({ outcome: "nothingNew" });
  });

  it("keeps the paper the reader printed while the regular one was being fetched", async () => {
    const { deps } = printing(since(noon - 3_600_000));
    let saved = JSON.stringify(today);
    const store = { read: async () => saved, write: async (json: string) => void (saved = json) };
    // The reader's own Paper gives back what it printed last when the pool is no newer.
    const reader: EditionDependencies = {
      ...deps,
      store,
      fetchEdition: async () => {
        await printPaperNow(reader, today, false);
        return { kind: "fetched", json: JSON.parse(saved) };
      },
    };
    expect(await refreshSaved(reader, today)).toEqual({ network: "online", saved: null });
    expect(JSON.parse(saved)).toMatchObject({ date: "2026-12-14", edition: { cutoff: noon - 55 * 60_000 } });
  });

  it("is not late when the delivery time moves to before it was printed", async () => {
    const { deps } = printing(since(noon - 3_600_000));
    let saved = JSON.stringify({ ...today, date: "2026-12-13" });
    const store = { read: async () => saved, write: async (json: string) => void (saved = json) };
    const evening = { ...deps, store, clock: { deliveryTime: "18:00", timezone: "Europe/London" } };
    await printPaperNow(evening, JSON.parse(saved), false);
    const fetchEdition = async (): Promise<FetchedJson> => ({ kind: "fetched", json: today });
    const morning = { ...evening, fetchEdition, clock: { deliveryTime: "06:30", timezone: "Europe/London" } };
    const opened = await openEdition(morning);
    expect(opened.state).toMatchObject({
      kind: "ready",
      notice: null,
      bundle: { printedOn: "2026-12-14", edition: { nextDelivery: Date.UTC(2026, 11, 15, 6, 30) } },
    });
    expect(await refreshSaved(morning, JSON.parse(saved))).toEqual({ network: "online", saved: null });
  });

  it("says when it is offline, when nothing usable came, and when the phone can't save it", async () => {
    const { deps } = printing(since(noon - 3_600_000));
    const offline = { ...deps, fetchNow: async (): Promise<FetchedJson> => ({ kind: "offline", cause: "none" }) };
    expect(await printPaperNow(offline, today, false)).toEqual({ outcome: "offline" });
    expect(await printPaperNow({ ...deps, fetchNow: async () => failed }, today, false)).toEqual({ outcome: "failed" });
    const full = { ...deps.store, write: async () => Promise.reject(new Error("The disk is full")) };
    expect(await printPaperNow({ ...deps, store: full }, today, false)).toEqual({ outcome: "failed" });
  });
});

describe("refreshSaved", () => {
  it("saves a newer build for the next open, without touching the one on screen", async () => {
    const { deps, written } = dependencies(yesterday, fetchedToday);
    expect(await refreshSaved(deps, yesterday)).toEqual({ network: "online", saved: today });
    expect(written).toHaveLength(1);
  });

  it("saves nothing when the server has the same build, or an older one", async () => {
    for (const json of [fixture, yesterday]) {
      const { deps, written } = dependencies(today, { kind: "fetched", json });
      expect(await refreshSaved(deps, today)).toEqual({ network: "online", saved: null });
      expect(written).toHaveLength(0);
    }
  });

  it("reports offline, so the screen can say so", async () => {
    const { deps } = dependencies(today, offline);
    expect(await refreshSaved(deps, today)).toEqual({ network: "offline", saved: null });
  });
});

describe("keeping the Edition that a new one replaces (spec 015)", () => {
  it.each([
    ["opening the app", async (deps: EditionDependencies) => openEdition(deps)],
    ["the refresh behind a saved Edition", async (deps: EditionDependencies) => refreshSaved(deps, yesterday)],
    ["the background download", async (deps: EditionDependencies) => downloadEdition(deps)],
  ])("does so for %s", async (_, arrive) => {
    const { deps } = dependencies(yesterday, fetchedToday);
    const kept: string[] = [];
    const earlierStore = {
      read: async () => null,
      write: async (json: string) => {
        kept.push(json);
      },
    };
    await arrive({ ...deps, earlierStore });
    const dates = kept.map((json) => (JSON.parse(json) as EditionBundle[]).map((bundle) => bundle.date));
    expect(dates).toEqual([["2026-12-13"]]);
  });
});

describe("downloadEdition", () => {
  it("fetches nothing while the saved Edition is today's", async () => {
    const fetchEdition = jest.fn(async () => fetchedToday);
    const { deps } = dependencies(today, fetchedToday);
    expect(await downloadEdition({ ...deps, fetchEdition })).toEqual({ outcome: "current" });
    expect(fetchEdition).not.toHaveBeenCalled();
  });

  it("saves today's Edition after the delivery time, for the next open", async () => {
    for (const saved of [yesterday, null]) {
      const { deps, written } = dependencies(saved, fetchedToday);
      expect(await downloadEdition(deps)).toEqual({ outcome: "saved", bundle: today });
      expect(written).toHaveLength(1);
    }
  });

  it("saves nothing when the server has nothing newer, and says so", async () => {
    const { deps, written } = dependencies(yesterday, { kind: "fetched", json: yesterday });
    expect(await downloadEdition(deps)).toEqual({ outcome: "unchanged" });
    const older = dependencies(today, { kind: "fetched", json: yesterday });
    expect(await downloadEdition({ ...older.deps, now: today.edition.nextDelivery })).toEqual({
      outcome: "unchanged",
    });
    expect([...written, ...older.written]).toHaveLength(0);
  });

  it("reports being offline, or a server that failed", async () => {
    expect(await downloadEdition(dependencies(yesterday, offline).deps)).toEqual({ outcome: "offline" });
    expect(await downloadEdition(dependencies(yesterday, failed).deps)).toEqual({ outcome: "failed" });
  });
});
