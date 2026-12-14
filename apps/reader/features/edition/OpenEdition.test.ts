import { describe, expect, it, jest } from "@jest/globals";
import { type EditionBundle, parseEditionBundle } from "@masthead/core";
import fixture from "@masthead/core/fixtures/EditionBundle.json";

import type { FetchedEdition } from "./EditionSource";
import { type EditionDependencies, openEdition, refreshSaved } from "./OpenEdition";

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

function dependencies(saved: EditionBundle | string | null, fetched: FetchedEdition) {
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
  };
  return { deps, written, logged, noted };
}

const offline: FetchedEdition = { kind: "offline", cause: new TypeError("Network request failed") };
const failed: FetchedEdition = { kind: "failed", reason: "http://localhost:8090/edition.json answered 503" };
const fetchedToday: FetchedEdition = { kind: "fetched", json: fixture };

describe("openEdition", () => {
  it("fetches today's Edition, shows it and saves it for offline", async () => {
    const { deps, written } = dependencies(null, fetchedToday);
    const opened = await openEdition(deps);
    expect(opened).toEqual({ state: { kind: "ready", bundle: today, offline: null }, refreshAfter: null });
    expect(written).toHaveLength(1);
    expect(parseEditionBundle(JSON.parse(written[0] as string))).toEqual({ ok: true, bundle: today });
  });

  it("shows a saved Edition that is still today's at once, and refreshes behind it", async () => {
    const fetchEdition = jest.fn(async () => fetchedToday);
    const { deps } = dependencies(today, fetchedToday);
    const opened = await openEdition({ ...deps, fetchEdition });
    expect(opened).toEqual({ state: { kind: "ready", bundle: today, offline: null }, refreshAfter: today });
    expect(fetchEdition).not.toHaveBeenCalled();
  });

  it("shows yesterday's saved Edition with the offline line when there is no network", async () => {
    const { deps } = dependencies(yesterday, offline);
    expect((await openEdition(deps)).state).toEqual({ kind: "ready", bundle: yesterday, offline: "older" });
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

  it("shows the saved Edition rather than an error when the server fails", async () => {
    const { deps } = dependencies(yesterday, failed);
    expect((await openEdition(deps)).state).toEqual({ kind: "ready", bundle: yesterday, offline: null });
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
    expect((await openEdition({ ...deps, store })).state).toEqual({ kind: "ready", bundle: today, offline: null });
    expect(logged).toEqual([
      "The saved Edition could not be read",
      "Today's Edition could not be saved for offline reading",
    ]);
  });
});

describe("refreshSaved", () => {
  it("saves a different build for the next open, without touching the one on screen", async () => {
    const { deps, written } = dependencies(yesterday, fetchedToday);
    expect(await refreshSaved(deps, yesterday)).toBe("online");
    expect(written).toHaveLength(1);
  });

  it("saves nothing when the server has the same build", async () => {
    const { deps, written } = dependencies(today, fetchedToday);
    expect(await refreshSaved(deps, today)).toBe("online");
    expect(written).toHaveLength(0);
  });

  it("reports offline, so the screen can say so", async () => {
    const { deps } = dependencies(today, offline);
    expect(await refreshSaved(deps, today)).toBe("offline");
  });
});
