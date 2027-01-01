import { describe, expect, it, jest } from "@jest/globals";
import { keepLink, park, printParked, waitingLinks } from "@slowpaper/core";

import { NotSaved } from "../app-shell/KeptStore";
import { fileInMemory } from "./ParkedFixture";
import { parkedFor, parkedStoreFrom } from "./ParkedStore";

jest.mock("./ParkedFile", () => ({ parkedFile: {} }));

const at = Date.UTC(2026, 11, 13, 20);
const url = "https://nos.nl/a";
const parkOne = (parked: Parameters<typeof park>[0]) => park(parked, { url, title: "A", at });

describe("the parked pages on the phone", () => {
  it("are there again after a restart", async () => {
    const file = fileInMemory();
    await parkedStoreFrom(file, jest.fn()).change(parkOne);
    expect(waitingLinks(parkedStoreFrom(file, jest.fn()).current())).toMatchObject([{ url, title: "A" }]);
  });

  it("change at once, and tell the screen", async () => {
    const store = parkedStoreFrom(fileInMemory(), jest.fn());
    const listener = jest.fn();
    const stop = store.subscribe(listener);
    const saved = store.change(parkOne);
    expect(store.current().links).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);
    await saved;
    stop();
    await store.change((parked) => keepLink(parked, url, true));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("write nothing when nothing changed", async () => {
    const file = fileInMemory();
    const store = parkedStoreFrom(file, jest.fn());
    await store.change((parked) => parked);
    expect(file.text).toBeNull();
  });

  it("undo a change that the phone couldn't save", async () => {
    const file = { ...fileInMemory(), write: async () => Promise.reject(new Error("Full")) };
    const store = parkedStoreFrom(file, jest.fn());
    await expect(store.change(parkOne)).rejects.toBeInstanceOf(NotSaved);
    expect(store.current().links).toEqual([]);
  });

  it("are kept aside when they are unusable, and the reader starts afresh", async () => {
    for (const text of ["{", '{"version":9}']) {
      const file = fileInMemory(text);
      const log = jest.fn();
      const store = parkedStoreFrom(file, log);
      expect(store.current().links).toEqual([]);
      await store.change(parkOne);
      expect(file.aside).toEqual([text]);
      expect(log).toHaveBeenCalledTimes(1);
    }
  });

  it("are never written over while they can't be read", async () => {
    let isLocked = true;
    const file = fileInMemory();
    await parkedStoreFrom(file, jest.fn()).change(parkOne);
    const before = file.text;
    const readSync = (): string | null => {
      if (isLocked) {
        throw new Error("Locked");
      }
      return file.text;
    };
    const store = parkedStoreFrom({ ...file, readSync }, jest.fn());
    expect(store.current().links).toEqual([]);
    await expect(store.change((parked) => park(parked, { url: "https://b.nl/", title: "B", at }))).rejects.toThrow();
    expect(file.text).toBe(before);
    isLocked = false;
    expect(store.current().links).toHaveLength(1);
  });
});

describe("the pages for a paper", () => {
  const waiting = parkOne({ links: [], lastPrinted: "2026-12-13" });

  it("are what waited when it was first opened, before that is saved and after", () => {
    expect(parkedFor(waiting, { date: "2026-12-14" }, false)).toHaveLength(1);
    expect(parkedFor(printParked(waiting, { date: "2026-12-14" }), { date: "2026-12-14" }, false)).toHaveLength(1);
  });

  it("are none for a paper that fills in, so today's still has them", () => {
    expect(parkedFor({ ...waiting, lastPrinted: "2026-12-10" }, { date: "2026-12-13" }, true)).toEqual([]);
  });
});
