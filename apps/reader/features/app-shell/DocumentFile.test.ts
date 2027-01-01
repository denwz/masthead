import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import { documentFile } from "./DocumentFile";

const mockFiles = new Map<string, string>();
/** Stops the phone in the middle of the next step of this kind, as a crash would. */
let mockCrash: "write" | "move" | null = null;

jest.mock("expo-file-system", () => {
  class File {
    private path: string;
    constructor(...parts: unknown[]) {
      this.path = parts.map((part) => String(part)).join("/");
    }
    get exists(): boolean {
      return mockFiles.has(this.path);
    }
    textSync(): string {
      return mockFiles.get(this.path) ?? "";
    }
    /** Like the phone's, not in one step: the old text is gone before the new one is complete. */
    async write(text: string): Promise<void> {
      mockFiles.set(this.path, text.slice(0, 3));
      await Promise.resolve();
      if (mockCrash === "write") {
        throw new Error("Crashed while writing");
      }
      mockFiles.set(this.path, text);
    }
    /** Like the phone's: overwriting removes the destination first. */
    moveSync(to: File, options?: { overwrite?: boolean }): void {
      if (mockFiles.has(to.path) && options?.overwrite !== true) {
        throw new Error("The destination exists");
      }
      mockFiles.delete(to.path);
      if (mockCrash === "move") {
        throw new Error("Crashed while moving");
      }
      mockFiles.set(to.path, this.textSync());
      mockFiles.delete(this.path);
      this.path = to.path;
    }
    async move(to: File, options?: { overwrite?: boolean }): Promise<void> {
      this.moveSync(to, options);
    }
  }
  return { Paths: { document: "documents" }, File };
});

const ownPaperFile = documentFile("own-paper");

const first = '{"paper":"the first"}';
const second = '{"paper":"the second"}';

describe("a file the reader's own things are kept in", () => {
  beforeEach(() => {
    mockFiles.clear();
    mockCrash = null;
  });

  it("is null before anything is saved, then gives back the last text saved", async () => {
    expect(ownPaperFile.readSync()).toBeNull();
    await ownPaperFile.write(first);
    await ownPaperFile.write(second);
    expect(ownPaperFile.readSync()).toBe(second);
    expect([...mockFiles.keys()]).toEqual(["documents/own-paper.json"]);
  });

  it("keeps the last whole Paper when the app stops while saving", async () => {
    await ownPaperFile.write(first);
    mockCrash = "write";
    await expect(ownPaperFile.write(second)).rejects.toThrow("Crashed");
    expect(ownPaperFile.readSync()).toBe(first);
  });

  it("finds the new Paper when the app stops between removing the old one and putting the new one there", async () => {
    await ownPaperFile.write(first);
    mockCrash = "move";
    await expect(ownPaperFile.write(second)).rejects.toThrow("Crashed");
    mockCrash = null;
    expect(ownPaperFile.readSync()).toBe(second);
    expect([...mockFiles.keys()]).toEqual(["documents/own-paper.json"]);
  });

  it("saves edits made in quick succession one after the other, so the last one stays", async () => {
    await Promise.all([ownPaperFile.write(first), ownPaperFile.write(second)]);
    expect(ownPaperFile.readSync()).toBe(second);
  });

  it("goes on saving after one that failed", async () => {
    mockCrash = "write";
    await expect(ownPaperFile.write(first)).rejects.toThrow("Crashed");
    mockCrash = null;
    await ownPaperFile.write(second);
    expect(ownPaperFile.readSync()).toBe(second);
  });

  it("moves an unusable Paper aside, and says at once when it cannot", async () => {
    await ownPaperFile.write(first);
    mockCrash = "move";
    expect(() => ownPaperFile.keepAside()).toThrow("Crashed");
    mockCrash = null;
    ownPaperFile.keepAside();
    expect(ownPaperFile.readSync()).toBeNull();
    expect([...mockFiles.keys()]).toEqual([expect.stringMatching(/^documents\/own-paper\.unreadable-\d+\.json$/)]);
  });
});
