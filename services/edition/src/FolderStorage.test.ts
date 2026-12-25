import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";

import { folderStorage } from "./FolderStorage.ts";

describe("folder storage", () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "slowpaper-storage-"));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it("writes an object with its Cache-Control, and reads it back", async () => {
    const storage = folderStorage(root);
    assert.equal(await storage.get("papers/p/latest.json"), null);
    assert.equal(await storage.cacheControl("papers/p/latest.json"), null);
    assert.equal(
      await storage.put("papers/p/latest.json", "{}\n", { cacheControl: "max-age=60", overwrite: true }),
      "written",
    );
    assert.equal(await storage.get("papers/p/latest.json"), "{}\n");
    assert.equal(await storage.cacheControl("papers/p/latest.json"), "max-age=60");
  });

  it("replaces an object only when asked to", async () => {
    const storage = folderStorage(root);
    const options = { cacheControl: "immutable", overwrite: false };
    assert.equal(await storage.put("a.json", "first", options), "written");
    assert.equal(await storage.put("a.json", "second", options), "exists");
    assert.equal(await storage.get("a.json"), "first");
    assert.equal(await storage.put("a.json", "third", { ...options, overwrite: true }), "written");
    assert.equal(await storage.get("a.json"), "third");
  });

  it("removes objects with their Cache-Control, passing over one that is not there", async () => {
    const storage = folderStorage(root);
    await storage.put("papers/p/hours/2027-01-10T05Z.json", "{}", { cacheControl: "immutable", overwrite: false });
    await storage.remove(["papers/p/hours/2027-01-10T05Z.json", "papers/p/hours/2027-01-10T06Z.json"]);
    assert.equal(await storage.get("papers/p/hours/2027-01-10T05Z.json"), null);
    assert.equal(await storage.cacheControl("papers/p/hours/2027-01-10T05Z.json"), null);
  });

  it("lists the objects in a folder, without their Cache-Control or the folders within it", async () => {
    const storage = folderStorage(root);
    assert.deepEqual(await storage.list("papers/p"), []);
    for (const path of ["papers/p/a.json", "papers/p/b.json", "papers/p/hours/c.json"]) {
      await storage.put(path, "{}", { cacheControl: "x", overwrite: true });
    }
    assert.deepEqual((await storage.list("papers/p")).sort(), ["a.json", "b.json"]);
  });

  it("passes on errors other than a missing or existing file", async () => {
    const storage = folderStorage(root);
    await writeFile(join(root, "papers"), "a file where a folder should be");
    await assert.rejects(storage.put("papers/p/a.json", "{}", { cacheControl: "x", overwrite: false }));
    await assert.rejects(storage.get("papers/p/a.json"));
    await assert.rejects(storage.list("papers"));
  });
});
