import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";

import { parkedStoreFrom } from "./ParkedStore";
import { sharedInbox } from "./SharedInbox.web";
import { takeInShared } from "./SharedPages";

jest.mock("expo-file-system", () => ({}));

const before = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
let kept: Record<string, string>;

/** As in a browser, what is kept stands on the storage itself, and its methods don't. */
function storageWith(items: Record<string, string>): Record<string, string> {
  return Object.create(
    {
      getItem: (key: string) => kept[key] ?? null,
      removeItem: (key: string) => delete kept[key],
    },
    Object.getOwnPropertyDescriptors(items),
  ) as Record<string, string>;
}

const page = (url: string, at: number): string =>
  JSON.stringify({ url, title: `Page ${at}`, summary: "Its line.", at });

beforeEach(() => {
  kept = storageWith({
    "slowpaper.shared.page-2": page("https://courier.example/b", 2),
    "slowpaper.shared.page-1": page("https://courier.example/a", 1),
    "slowpaper.paper": "{}",
  });
  Object.defineProperty(globalThis, "localStorage", { value: kept, configurable: true });
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, "localStorage");
  if (before !== undefined) {
    Object.defineProperty(globalThis, "localStorage", before);
  }
});

it("takes in the pages that the Slowpaper button parked, once, without asking their sites for a title", async () => {
  const file = { readSync: () => null, write: async () => undefined, keepAside: () => undefined };
  const store = parkedStoreFrom(file, () => undefined);
  await takeInShared(store, sharedInbox);
  expect(store.current().links).toMatchObject([
    { url: "https://courier.example/a", title: "Page 1", summary: "Its line.", needsTitle: false },
    { url: "https://courier.example/b", title: "Page 2", summary: "Its line.", needsTitle: false },
  ]);
  expect(Object.keys(kept)).toEqual(["slowpaper.paper"]);
});
