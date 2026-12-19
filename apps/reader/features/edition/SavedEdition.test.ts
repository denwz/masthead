import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import { removeRetiredSavedEdition, savedEditionStore } from "./SavedEdition";

const mockFiles = new Map<string, string>();
const mockFolders = new Set<string>();
let mockUnreadable = false;

jest.mock("expo-file-system", () => {
  const join = (parts: unknown[]): string => parts.map((part) => String(part)).join("/");
  class Directory {
    private readonly path: string;
    constructor(...parts: unknown[]) {
      this.path = join(parts);
    }
    create(): void {
      mockFolders.add(this.path);
    }
    toString(): string {
      return this.path;
    }
  }
  class File {
    private readonly path: string;
    constructor(...parts: unknown[]) {
      this.path = join(parts);
    }
    get exists(): boolean {
      if (mockUnreadable) {
        throw new Error("No access");
      }
      return mockFiles.has(this.path);
    }
    async text(): Promise<string> {
      return mockFiles.get(this.path) ?? "";
    }
    async write(text: string): Promise<void> {
      if (!mockFolders.has(this.path.slice(0, this.path.lastIndexOf("/")))) {
        throw new Error(`No folder for ${this.path}`);
      }
      mockFiles.set(this.path, text);
    }
    delete(): void {
      mockFiles.delete(this.path);
    }
  }
  return { Paths: { document: "documents" }, Directory, File };
});

describe("the saved Editions", () => {
  beforeEach(() => {
    mockFiles.clear();
    mockFolders.clear();
    mockUnreadable = false;
  });

  it("keep each Paper's Edition apart", async () => {
    await savedEditionStore("morning-brief").write("brief");
    await savedEditionStore("world-desk").write("desk");
    expect(await savedEditionStore("morning-brief").read()).toBe("brief");
    expect(await savedEditionStore("world-desk").read()).toBe("desk");
    expect(await savedEditionStore("culture-review").read()).toBeNull();
    expect([...mockFiles.keys()]).toEqual([
      "documents/editions/morning-brief.json",
      "documents/editions/world-desk.json",
    ]);
  });

  it("remove the one Edition spec 004 kept, once", () => {
    mockFiles.set("documents/edition.json", "the masthead daily");
    removeRetiredSavedEdition();
    removeRetiredSavedEdition();
    expect(mockFiles.size).toBe(0);
  });

  it("log, rather than stop the app, when the retired Edition cannot be removed", () => {
    mockFiles.set("documents/edition.json", "the masthead daily");
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    mockUnreadable = true;
    removeRetiredSavedEdition();
    expect(logged).toHaveBeenCalledWith("The retired saved Edition could not be removed", expect.any(Error));
    logged.mockRestore();
  });
});
