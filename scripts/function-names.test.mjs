import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { accessSync, chmodSync, constants, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const appDir = path.resolve(import.meta.dirname, "../apps/reader");
const compiler = path.join(appDir, "plugins", "hermescWithoutNames.sh");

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

  const run = spawnSync(compiler, ["-emit-binary", "-O", "-out", bytecode, source], { encoding: "utf8" });

  assert.equal(run.status, 0, run.stderr);
  const written = readFileSync(bytecode, "latin1");
  assert.ok(written.includes("a text that stays"));
  assert.ok(!written.includes("aNameThatGoes"));
});

test("the iOS project can run that compiler after a build sent from Windows", async (context) => {
  context.after(() => chmodSync(compiler, 0o755));
  chmodSync(compiler, 0o644);

  const withoutFunctionNames = createRequire(import.meta.url)(path.join(appDir, "plugins", "withoutFunctionNames.js"));
  const { mods } = withoutFunctionNames({ name: "Slowpaper", slug: "slowpaper" });
  await mods.ios.xcodeproj({
    modRequest: { nextMod: (config) => config },
    modResults: { updateBuildProperty: () => {} },
  });

  accessSync(compiler, constants.X_OK);
});

test("Git on Windows keeps the line endings that shell scripts need", () => {
  const run = spawnSync("git", ["check-attr", "eol", "--", compiler], { cwd: appDir, encoding: "utf8" });
  assert.match(run.stdout, /eol: lf/);
});
