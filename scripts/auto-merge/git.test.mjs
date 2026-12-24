import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { changeOf, git } from "./git.mjs";

describe("changeOf", () => {
  const start = process.cwd();
  /** @param {string} file @param {string} text */
  const commit = (file, text) => {
    writeFileSync(file, text);
    git("add", file);
    git("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "--quiet", "--message", file);
    return git("rev-parse", "HEAD").trim();
  };
  const mergeMain = () => {
    git("switch", "--quiet", "topic");
    git("-c", "user.name=Test", "-c", "user.email=test@example.com", "merge", "--quiet", "--no-edit", "main");
    return git("rev-parse", "HEAD").trim();
  };
  /** @param {string} file @param {string} text */
  const commitOnMain = (file, text) => {
    git("switch", "--quiet", "main");
    git("update-ref", "refs/remotes/origin/main", commit(file, text));
  };

  const lines = ["one", "two", "three", "four", "five", "six", "seven", "eight"];
  const shelf = (/** @type {string} */ first, /** @type {string} */ last) => [first, ...lines, last].join("\n") + "\n";
  let checked = "";

  before(() => {
    process.chdir(mkdtempSync(path.join(tmpdir(), "change-of-")));
    git("init", "--quiet", "--initial-branch", "main");
    git("update-ref", "refs/remotes/origin/main", commit("shelf.txt", shelf("a", "z")));
    git("switch", "--quiet", "--create", "topic");
    checked = commit("shelf.txt", shelf("a", "changed"));
  });
  after(() => process.chdir(start));

  it("stays the same after an update from main that left the same files alone", () => {
    commitOnMain("other.txt", "elsewhere\n");
    assert.equal(changeOf(mergeMain()), changeOf(checked));
  });

  it("differs once main changed one of the same files", () => {
    commitOnMain("shelf.txt", shelf("changed on main", "z"));
    assert.notEqual(changeOf(mergeMain()), changeOf(checked));
  });

  it("differs after a new commit", () => {
    assert.notEqual(changeOf(commit("shelf.txt", shelf("a", "changed again"))), changeOf(checked));
  });
});
