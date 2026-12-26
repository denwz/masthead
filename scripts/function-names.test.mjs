import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const appDir = path.resolve(import.meta.dirname, "../apps/reader");

test("release builds use the compiler that leaves function names out", () => {
  const { expo } = JSON.parse(readFileSync(path.join(appDir, "app.json"), "utf8"));
  assert.ok(expo.plugins.includes("./plugins/withoutFunctionNames"));
});

test("that compiler writes no function names", (context) => {
  const folder = mkdtempSync(path.join(tmpdir(), "function-names-"));
  context.after(() => rmSync(folder, { recursive: true }));
  const source = path.join(folder, "index.js");
  const bytecode = path.join(folder, "index.hbc");
  writeFileSync(source, 'print("a text that stays", function aNameThatGoes() {});');

  const compiler = path.join(appDir, "plugins", "hermescWithoutNames.sh");
  const run = spawnSync(compiler, ["-emit-binary", "-O", "-out", bytecode, source], { encoding: "utf8" });

  assert.equal(run.status, 0, run.stderr);
  const written = readFileSync(bytecode, "latin1");
  assert.ok(written.includes("a text that stays"));
  assert.ok(!written.includes("aNameThatGoes"));
});
