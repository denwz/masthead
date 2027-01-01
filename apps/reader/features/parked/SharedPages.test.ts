import { describe, expect, it, jest } from "@jest/globals";
import { printParked } from "@slowpaper/core";

import { fileInMemory, storeInMemory } from "./ParkedFixture";
import { parkedStoreFrom } from "./ParkedStore";
import type { SharedInbox } from "./SharedInbox";
import { takeInShared } from "./SharedPages";

const at = Date.UTC(2026, 11, 31, 7);
const page = (number: number) => ({ url: `https://nos.nl/${number}`, title: `Page ${number}`, summary: null, at });

function inboxWith(texts: string[]): SharedInbox & { left: Map<string, string> } {
  const left = new Map(texts.map((text, index) => [`${index}.json`, text]));
  return {
    left,
    isHere: () => true,
    files: () =>
      [...left].map(([name, text]) => ({ name, readSync: () => text, remove: () => void left.delete(name) })),
  };
}

const unexpected = (message: string): never => {
  throw new Error(message);
};

describe("pages shared from other apps (spec 021, step 1)", () => {
  it("are parked at once, in the order they were shared, and leave the inbox once they are saved", async () => {
    const store = storeInMemory();
    const inbox = inboxWith([page(1), page(2)].map((shared) => JSON.stringify(shared)));
    const done = takeInShared(store, inbox, unexpected);
    expect(store.current().links.map(({ title }) => title)).toEqual(["Page 1", "Page 2"]);
    expect(inbox.left.size).toBe(2);
    await done;
    expect(inbox.left.size).toBe(0);
  });

  it("are taken in once, also when the reader comes back twice in a row", async () => {
    const store = storeInMemory();
    const inbox = inboxWith([JSON.stringify(page(1))]);
    const first = takeInShared(store, inbox, unexpected);
    await store.change((parked) => printParked(parked, { date: "2026-12-31" }));
    await Promise.all([first, takeInShared(store, inbox, unexpected)]);
    expect(store.current().links.map(({ isKept }) => isKept)).toEqual([false]);
  });

  it("stay in the inbox when the phone can't save them", async () => {
    const file = fileInMemory();
    file.write = () => Promise.reject(new Error("The phone is full"));
    const inbox = inboxWith([JSON.stringify(page(1))]);
    const log = jest.fn();
    const store = parkedStoreFrom(file, log);
    await takeInShared(store, inbox, log);
    expect(store.current().links).toEqual([]);
    expect(inbox.left.size).toBe(1);
    expect(log).toHaveBeenCalledTimes(1);
  });

  it("don't wait for one that can't be read", async () => {
    const store = storeInMemory();
    const inbox = inboxWith(["{", JSON.stringify({ ...page(1), url: "file:///a" }), JSON.stringify(page(2))]);
    const log = jest.fn();
    await takeInShared(store, inbox, log);
    expect(store.current().links.map(({ title }) => title)).toEqual(["Page 2"]);
    expect([...inbox.left.keys()]).toEqual(["0.json", "1.json"]);
    expect(log).toHaveBeenCalledTimes(2);
  });
});
