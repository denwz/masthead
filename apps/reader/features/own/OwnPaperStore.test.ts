import { describe, expect, it, jest } from "@jest/globals";
import { ownPaperFrom, findStarterPaper, paperOfSubjects, type StarterPaper } from "@slowpaper/core";

import type { DocumentFile } from "../app-shell/DocumentFile";
import { ownPaperStoreFrom, PaperNotSaved } from "./OwnPaperStore";

jest.mock("./OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));

function fileHolding(text: string | null): DocumentFile & { written: string[]; keptAside: number } {
  const file = {
    written: [] as string[],
    keptAside: 0,
    readSync: jest.fn(() => text),
    write: async (value: string) => {
      file.written.push(value);
    },
    keepAside: () => {
      file.keptAside += 1;
    },
  };
  return file;
}

const morningBrief = findStarterPaper("morning-brief") as StarterPaper;
const noLog = (): void => undefined;

describe("the reader's own Paper", () => {
  it("is none before the first edit", () => {
    expect(ownPaperStoreFrom(fileHolding(null), noLog).current()).toBeNull();
  });

  it("copies the Starter Paper on the first edit, applies it, saves it and tells those who listen", async () => {
    const file = fileHolding(null);
    const store = ownPaperStoreFrom(file, noLog);
    const listener = jest.fn();
    store.subscribe(listener);

    const own = await store.edit({ kind: "setTrust", sourceId: "futurity", trust: "trusted" }, "morning-brief");

    expect(own.from).toBe("morning-brief");
    expect(own.paper.sources.find((source) => source.sourceId === "futurity")?.trust).toBe("trusted");
    expect(store.current()).toBe(own);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(JSON.parse(file.written[0] as string)).toEqual({ version: 1, ...own });
  });

  it("reads the saved Paper back once, and edits it from there", async () => {
    const saved = { version: 1, from: "morning-brief", paper: ownPaperFrom(morningBrief) };
    const file = fileHolding(JSON.stringify(saved));
    const store = ownPaperStoreFrom(file, noLog);
    expect(store.current()?.paper.name).toBe("The Morning Brief, yours");
    const renamed = await store.edit({ kind: "renamePaper", name: "My Brief" });
    expect(renamed.paper.name).toBe("My Brief");
    expect(file.readSync).toHaveBeenCalledTimes(1);
  });

  it("starts with a new reader's first Paper, once", async () => {
    const file = fileHolding(null);
    const store = ownPaperStoreFrom(file, noLog);
    const first = paperOfSubjects(["world"]);
    await store.start(first);
    expect(store.current()).toEqual(first);
    expect(JSON.parse(file.written[0] as string)).toEqual({ version: 1, ...first });
    await expect(store.start(paperOfSubjects(["arts"]))).rejects.toThrow(/already/);
    expect(store.current()).toEqual(first);
  });

  it("refuses an edit with nothing to copy, and one that does not fit, changing nothing", async () => {
    const store = ownPaperStoreFrom(fileHolding(null), noLog);
    await expect(store.edit({ kind: "renamePaper", name: "X" })).rejects.toThrow(/no paper to edit/);
    await expect(store.edit({ kind: "renamePaper", name: "X" }, "masthead-daily")).rejects.toThrow(/no paper to edit/);
    await expect(store.edit({ kind: "renamePaper", name: " " }, "morning-brief")).rejects.toThrow(/blank/);
    expect(store.current()).toBeNull();
  });

  it("keeps an unusable file aside and says so, so the next edit never overwrites it", () => {
    const log = jest.fn();
    for (const text of ["{", JSON.stringify({ version: 9 })]) {
      const file = fileHolding(text);
      expect(ownPaperStoreFrom(file, log).current()).toBeNull();
      expect(file.keptAside).toBe(1);
    }
    expect(log.mock.calls.map(([message]) => String(message).split(":")[0])).toEqual([
      "Your paper is unusable and was kept aside",
      "Your paper is unusable and was kept aside",
    ]);
  });

  it("remembers, for this run, the Starter Paper an unusable file came from, when the file still names one", () => {
    expect(ownPaperStoreFrom(fileHolding(null), noLog).keptAside()).toBeNull();
    const named = fileHolding(JSON.stringify({ version: 9, from: "morning-brief" }));
    expect(ownPaperStoreFrom(named, noLog).keptAside()).toEqual({ from: "morning-brief" });
    for (const text of ["{", JSON.stringify({ from: "masthead-daily" }), JSON.stringify([1])]) {
      expect(ownPaperStoreFrom(fileHolding(text), noLog).keptAside()).toEqual({ from: null });
    }
  });

  it("never writes over a Paper it could not read, and has it back once it can (decision 16)", async () => {
    const log = jest.fn();
    let isLocked = true;
    const file = fileHolding(JSON.stringify({ version: 1, from: "morning-brief", paper: ownPaperFrom(morningBrief) }));
    const text = file.readSync();
    file.readSync = jest.fn(() => {
      if (isLocked) {
        throw new Error("The phone is locked");
      }
      return text;
    });
    const store = ownPaperStoreFrom(file, log);
    const listener = jest.fn();
    store.subscribe(listener);
    const rename = { kind: "renamePaper", name: "Written over" } as const;

    expect(store.current()).toBeNull();
    expect(store.keptAside()).toBeNull();
    await expect(store.edit(rename, "morning-brief")).rejects.toBeInstanceOf(PaperNotSaved);
    expect(file.written).toEqual([]);

    // The edit was made to a copy on screen, not to the reader's own Paper, so it is refused once more.
    isLocked = false;
    await expect(store.edit(rename, "morning-brief")).rejects.toBeInstanceOf(PaperNotSaved);
    expect(file.written).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.current()?.paper.name).toBe("The Morning Brief, yours");

    await store.edit({ kind: "renamePaper", name: "My Brief" }, "morning-brief");
    expect(JSON.parse(file.written[0] as string).paper.name).toBe("My Brief");
    expect(log.mock.calls.filter(([message]) => message === "Your paper could not be read")).toHaveLength(1);
  });

  it("never writes over an unusable Paper it could not keep aside", async () => {
    const file = fileHolding(JSON.stringify({ version: 9, from: "morning-brief" }));
    let isStuck = true;
    const keepAside = jest.fn(() => {
      if (isStuck) {
        throw new Error("Read-only");
      }
      file.readSync = jest.fn(() => null);
    });
    const store = ownPaperStoreFrom({ ...file, readSync: () => file.readSync(), keepAside }, noLog);
    const edit = { kind: "renamePaper", name: "Mine" } as const;
    expect(store.keptAside()).toEqual({ from: "morning-brief" });
    await expect(store.edit(edit, "morning-brief")).rejects.toBeInstanceOf(PaperNotSaved);
    expect(file.written).toEqual([]);
    isStuck = false;
    expect(store.current()).toBeNull();
    expect((await store.edit(edit, "morning-brief")).paper.name).toBe("Mine");
    expect(store.keptAside()).toEqual({ from: "morning-brief" });
  });

  it("logs a file it cannot read, keep aside or save, and undoes an edit it cannot save", async () => {
    const log = jest.fn();
    const failing: DocumentFile = {
      readSync: () => {
        throw new Error("No access");
      },
      write: async () => {
        throw new Error("Disk full");
      },
      keepAside: () => undefined,
    };
    const store = ownPaperStoreFrom(failing, log);
    expect(store.current()).toBeNull();
    await expect(store.edit({ kind: "renamePaper", name: "Mine" }, "morning-brief")).rejects.toBeInstanceOf(
      PaperNotSaved,
    );
    expect(store.current()).toBeNull();

    const stuck: DocumentFile = {
      readSync: () => "{",
      write: async () => undefined,
      keepAside: () => {
        throw new Error("Read-only");
      },
    };
    ownPaperStoreFrom(stuck, log).current();
    expect(log.mock.calls.map(([message]) => String(message).split(":")[0])).toEqual([
      "Your paper could not be read",
      "Your paper could not be saved on the phone",
      "Your paper is unusable and was kept aside",
      "Your unusable paper could not be kept aside",
    ]);
  });
});
