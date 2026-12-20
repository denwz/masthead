import { describe, expect, it, jest } from "@jest/globals";
import { type EditionBundle, parseEditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";

import type { FetchedJson } from "./EditionSource";
import { downloadEdition, type EditionDependencies, openEdition, refreshSaved } from "./OpenEdition";

const parsed = parseEditionBundle(fixture);
if (!parsed.ok) {
  throw new Error(parsed.reason);
}
const today: EditionBundle = parsed.bundle;
const yesterday: EditionBundle = {
  ...today,
  date: "2026-12-13",
  edition: { ...today.edition, cutoff: today.edition.cutoff - 86_400_000, nextDelivery: today.edition.cutoff },
};
const duringToday = today.edition.cutoff + 3_600_000;

function dependencies(saved: EditionBundle | string | null, fetched: FetchedJson) {
  const written: string[] = [];
  const logged: string[] = [];
  const noted: string[] = [];
  const deps: EditionDependencies = {
    store: {
      read: async () => (saved === null || typeof saved === "string" ? saved : JSON.stringify(saved)),
      write: async (json) => {
        written.push(json);
      },
    },
    fetchEdition: async () => fetched,
    now: duringToday,
    log: (message) => {
      logged.push(message);
    },
    note: (message) => {
      noted.push(message);
    },
    prefetch: async () => true,
  };
  return { deps, written, logged, noted };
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
    expect((await openEdition(deps)).state).toEqual({ kind: "notArrived" });
    expect(noted).toEqual(["Today's Edition could not be fetched: offline"]);
    expect(logged).toEqual([]);
  });

  it("jams the presses when the server fails and nothing is saved, and logs why", async () => {
    const { deps, logged } = dependencies(null, failed);
    expect((await openEdition(deps)).state).toEqual({ kind: "error" });
    expect(logged).toEqual(["Today's Edition could not be fetched: http://localhost:8090/edition.json answered 503"]);
  });

  it("jams the presses on a bundle it cannot read, and logs the reason", async () => {
    const { deps, logged } = dependencies(null, { kind: "fetched", json: { version: 9 } });
    expect((await openEdition(deps)).state).toEqual({ kind: "error" });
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
      expect((await openEdition(deps)).state).toEqual({ kind: "notArrived" });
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
      "Today's Edition could not be saved for offline reading",
    ]);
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
