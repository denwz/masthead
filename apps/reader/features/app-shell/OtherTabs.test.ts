import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { paperOfSubjects, park, waitingLinks } from "@slowpaper/core";

import { type BackPageStore, backPageStoreFrom } from "../back-page/BackPageStore";
import { ownPaperStoreFrom } from "../own/OwnPaperStore";
import { parkedStoreFrom, type ParkedStore } from "../parked/ParkedStore";
import { documentFile } from "./DocumentFile.web";

jest.mock("expo-file-system", () => ({}));

const names = ["localStorage", "addEventListener"] as const;
const before = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
const noLog = (): void => undefined;
let tellTabs: (() => void)[];

beforeEach(() => {
  const kept = new Map<string, string>();
  tellTabs = [];
  const browser = {
    localStorage: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, text: string) => kept.set(key, text),
      removeItem: (key: string) => kept.delete(key),
    },
    addEventListener: (_event: "storage", tell: () => void) => tellTabs.push(tell),
  };
  names.forEach((name) => Object.defineProperty(globalThis, name, { value: browser[name], configurable: true }));
});

afterEach(() => {
  for (const [name, descriptor] of before) {
    Reflect.deleteProperty(globalThis, name);
    if (descriptor !== undefined) {
      Object.defineProperty(globalThis, name, descriptor);
    }
  }
});

describe("Slowpaper open in two tabs", () => {
  const parkPage = (tab: ParkedStore, name: string): Promise<void> =>
    tab.change((parked) => park(parked, { url: `https://courier.example/${name}`, title: name, at: 1 }));
  const titles = (tab: ParkedStore): (string | null)[] => waitingLinks(tab.current()).map(({ title }) => title);

  it("keeps the pages parked in both", async () => {
    const [one, two] = [parkedStoreFrom(documentFile("parked"), noLog), parkedStoreFrom(documentFile("parked"), noLog)];
    expect([titles(one), titles(two)]).toEqual([[], []]);
    await parkPage(one, "First");
    await parkPage(two, "Second");
    await parkPage(one, "Third");
    expect(titles(one)).toEqual(["First", "Second", "Third"]);
    expect(titles(parkedStoreFrom(documentFile("parked"), noLog))).toEqual(["First", "Second", "Third"]);
  });

  it("shows in one what the other parked, as soon as the browser tells", async () => {
    const [one, two] = [parkedStoreFrom(documentFile("parked"), noLog), parkedStoreFrom(documentFile("parked"), noLog)];
    const shown = jest.fn();
    two.subscribe(shown);
    expect(titles(two)).toEqual([]);
    await parkPage(one, "First");
    tellTabs.forEach((tell) => tell());
    expect(shown).toHaveBeenCalledTimes(1);
    expect(titles(two)).toEqual(["First"]);
  });

  it("edits the reader's paper as the other tab left it", async () => {
    const [one, two] = [documentFile("own-paper"), documentFile("own-paper")].map((file) =>
      ownPaperStoreFrom(file, noLog),
    ) as [ReturnType<typeof ownPaperStoreFrom>, ReturnType<typeof ownPaperStoreFrom>];
    expect([one.current(), two.current()]).toEqual([null, null]);
    await one.edit({ kind: "renamePaper", name: "My Brief" }, "morning-brief");
    const own = await two.edit({ kind: "setTrust", sourceId: "futurity", trust: "trusted" }, "morning-brief");
    expect(own.paper.name).toBe("My Brief");
    expect(own.paper.sources.find(({ sourceId }) => sourceId === "futurity")?.trust).toBe("trusted");
  });

  it("keeps the first paper started in the other tab", async () => {
    const [one, two] = [documentFile("own-paper"), documentFile("own-paper")].map((file) =>
      ownPaperStoreFrom(file, noLog),
    ) as [ReturnType<typeof ownPaperStoreFrom>, ReturnType<typeof ownPaperStoreFrom>];
    expect([one.current(), two.current()]).toEqual([null, null]);
    const first = paperOfSubjects(["world"]);
    await one.start(first);
    await expect(two.start(paperOfSubjects(["arts"]))).rejects.toThrow("has a paper of their own already");
    expect(two.current()).toEqual(one.current());
  });

  it("keeps the squares filled in in one when the other shows the fact of the day", async () => {
    const tab = (): BackPageStore => backPageStoreFrom(documentFile("back-page"), noLog);
    const [one, two] = [tab(), tab()];
    expect([one.current().filled.sudoku, two.current().filled.sudoku]).toEqual([null, null]);
    const sudoku = { date: "2027-01-02", letters: "7 ", showsAnswers: false };
    one.fill("sudoku", sudoku);
    two.keepFact("morning-brief", { date: "2027-01-02", factId: "snow" });
    expect(tab().current()).toMatchObject({ filled: { sudoku }, facts: { snow: "2027-01-02" } });
  });
});
