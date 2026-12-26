// Fails when the reader's iOS JavaScript bundle (Hermes bytecode) is over budget: ADR 0002, condition 5.
// Usage: node scripts/check-bundle-budget.mjs [--limit <MiB>]
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const mebibyte = 1024 * 1024;
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const appDir = path.join(repoRoot, "apps", "reader");
const outputDir = path.join(repoRoot, "dist-budget");
const bundleDir = path.join(outputDir, "_expo", "static", "js", "ios");

const { values } = parseArgs({ options: { limit: { type: "string", default: "2.6" } } });
const limitMiB = Number(values.limit);
if (!Number.isFinite(limitMiB) || limitMiB <= 0) {
  console.error(`--limit must be a positive number of MiB, not "${values.limit}".`);
  process.exit(2);
}

// The compiler of a release build (plugins/withoutFunctionNames.js), put where Expo looks for one other than its own.
const hermesDir = mkdtempSync(path.join(tmpdir(), "budget-hermes-"));
mkdirSync(path.join(hermesDir, "build", "bin"), { recursive: true });
symlinkSync(path.join(appDir, "plugins", "hermescWithoutNames.sh"), path.join(hermesDir, "build", "bin", "hermesc"));

rmSync(outputDir, { recursive: true, force: true });
// Source maps on, as in a release build (plugins/withReleaseSourceMap.js): Hermes then leaves its debug info out.
const exportArgs = ["exec", "expo", "export", "--platform", "ios", "--source-maps", "--output-dir", outputDir];
const env = { ...process.env, REACT_NATIVE_OVERRIDE_HERMES_DIR: hermesDir };
const exportRun = spawnSync("pnpm", exportArgs, { cwd: appDir, env, stdio: "inherit" });
rmSync(hermesDir, { recursive: true });
if (exportRun.status !== 0) {
  console.error("expo export failed, so the bundle could not be measured. See the output above.");
  process.exit(exportRun.status ?? 1);
}

const bundles = readdirSync(bundleDir).filter((file) => file.endsWith(".hbc"));
if (bundles.length === 0) {
  console.error(`No Hermes bytecode (.hbc) found in ${bundleDir}.`);
  process.exit(1);
}

const sizeMiB = bundles.reduce((sum, file) => sum + statSync(path.join(bundleDir, file)).size, 0) / mebibyte;
console.log(`iOS JavaScript bundle (Hermes bytecode): ${sizeMiB.toFixed(2)} MiB of ${limitMiB} MiB allowed.`);
if (sizeMiB > limitMiB) {
  console.error(`Over budget by ${(sizeMiB - limitMiB).toFixed(2)} MiB. See ADR 0002, condition 5.`);
  process.exit(1);
}
