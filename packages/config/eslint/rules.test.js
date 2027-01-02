const path = require("node:path");
const { describe, expect, it } = require("@jest/globals");
const { ESLint } = require("eslint");

const appBoundaries = require("./appBoundaries");
const base = require("./base");
const coreBoundaries = require("./coreBoundaries");
const editionBoundaries = require("./editionBoundaries");
const { hermes } = require("./hermes");
const packageBoundaries = require("./packageBoundaries");
const serviceBoundaries = require("./serviceBoundaries");
const styles = require("./styles");

const repoRoot = path.resolve(__dirname, "../../..");

async function ruleIdsFor(config, filePath, code) {
  // React isn't installed in this package, so name the version the apps use instead of detecting it.
  const settings = { settings: { react: { version: "19.3" } } };
  const eslint = new ESLint({ cwd: repoRoot, overrideConfigFile: true, overrideConfig: [...config, settings] });
  const [result] = await eslint.lintText(code, { filePath: path.join(repoRoot, filePath) });
  return result.messages.map((message) => message.ruleId);
}

const appConfig = [...base, ...appBoundaries, ...styles];
const packageConfig = [...base, ...packageBoundaries];
const appFile = "apps/reader/features/example/Example.tsx";
const packageFile = "packages/ui/src/Example.tsx";
const serviceConfig = [...base, ...serviceBoundaries];
const serviceFile = "services/ingest/src/Example.ts";
const editionConfig = [...base, ...editionBoundaries];
const editionFile = "services/edition/src/Example.ts";
const coreConfig = [...base, ...coreBoundaries];
const coreFile = "packages/core/src/Example.ts";
const coreTestFile = "packages/core/src/Example.test.ts";

describe("style rules for apps", () => {
  it.each([
    ["a colour literal", 'export const style = { color: "#000" };'],
    ["a colour literal in JSX", 'export const element = <View backgroundColor="#fff" />;'],
    ["a numeric font size", "export const style = { fontSize: 17 };"],
    ["a numeric line height", "export const style = { lineHeight: 28 };"],
    ["a font family name", 'export const style = { fontFamily: "Newsreader_700Bold" };'],
  ])("rejects %s", async (_case, code) => {
    expect(await ruleIdsFor(appConfig, appFile, code)).toContain("no-restricted-syntax");
  });

  it("accepts colours and sizes taken from tokens", async () => {
    const code = [
      "declare const palette: { ink: string };",
      "declare const space: { m: number };",
      'export const style = { color: palette.ink, padding: space.m, backgroundColor: "transparent" };',
    ].join("\n");
    expect(await ruleIdsFor(appConfig, appFile, code)).not.toContain("no-restricted-syntax");
  });
});

describe("what the app's engine lacks", () => {
  const lacking = [
    ["export const sorted = (list: number[]) => list.toSorted();", "no-restricted-properties"],
    ["export const list = new Intl.ListFormat();", "no-restricted-properties"],
    ["export const shared = new SharedArrayBuffer(8);", "no-restricted-globals"],
  ];

  it.each([
    ["the app", [...appConfig, ...hermes], appFile],
    ["packages/ui", [...packageConfig, ...hermes], packageFile],
    ["packages/core", coreConfig, coreFile],
  ])("is refused in %s", async (_place, config, file) => {
    for (const [code, rule] of lacking) {
      expect(await ruleIdsFor(config, file, code)).toContain(rule);
    }
  });

  it.each([
    ["the app", [...appConfig, ...hermes], "apps/reader/features/Example.test.ts"],
    ["packages/core", coreConfig, coreTestFile],
  ])("is allowed in the tests of %s, which run on Node", async (_place, config, file) => {
    for (const [code, rule] of lacking) {
      expect(await ruleIdsFor(config, file, code)).not.toContain(rule);
    }
  });
});

describe("patterns that make the app larger", () => {
  const readerConfig = [...base, ...appBoundaries, ...hermes, ...styles];

  it.each([
    ["the app", readerConfig, appFile],
    ["packages/ui", [...packageConfig, ...hermes], packageFile],
    ["packages/core", coreConfig, coreFile],
  ])("are refused in %s, and accepted when built while it runs", async (_place, config, file) => {
    for (const literal of ["/\\p{L}/u", "/[^\\p{L}\\p{N}]+/gu", "/\\P{Lu}/u"]) {
      expect(await ruleIdsFor(config, file, `export const pattern = ${literal};`)).toContain("no-restricted-syntax");
    }
    for (const pattern of ['new RegExp(String.raw`\\p{L}`, "u")', "/^p{2}[a-z]+$/u"]) {
      expect(await ruleIdsFor(config, file, `export const pattern = ${pattern};`)).not.toContain(
        "no-restricted-syntax",
      );
    }
  });
});

describe("import boundaries", () => {
  it.each([
    ["an app", 'import { thing } from "../../../apps/reader/thing";'],
    ["a service", 'import { thing } from "../../../services/edition/thing";'],
    ["a spike", 'import { thing } from "../../../spikes/edition-spike/src/design/Tokens";'],
  ])("rejects a package importing from %s", async (_case, code) => {
    expect(await ruleIdsFor(packageConfig, packageFile, code)).toContain("no-restricted-imports");
  });

  it.each([
    ["an app", 'import { thing } from "../../../apps/reader/thing";'],
    ["a spike", 'import { thing } from "../../../spikes/edition-spike/src/design/Tokens";'],
  ])("rejects a service importing from %s", async (_case, code) => {
    expect(await ruleIdsFor(serviceConfig, serviceFile, code)).toContain("no-restricted-imports");
  });

  it("lets a service import a shared package", async () => {
    const code = 'import { thing } from "@slowpaper/db";';
    expect(await ruleIdsFor(serviceConfig, serviceFile, code)).not.toContain("no-restricted-imports");
  });

  it("rejects an app importing from a spike", async () => {
    const code = 'import { thing } from "../../../../spikes/edition-spike/src/design/Tokens";';
    expect(await ruleIdsFor(appConfig, appFile, code)).toContain("no-restricted-imports");
  });

  it.each([
    ["the whole of expo-notifications", 'import { scheduleNotificationAsync } from "expo-notifications";'],
    ["its foreground handler", 'import { thing } from "expo-notifications/build/NotificationsHandler";'],
    ["the whole of expo-router", 'import { router } from "expo-router";'],
  ])("rejects an app importing %s", async (_case, code) => {
    expect(await ruleIdsFor(appConfig, appFile, code)).toContain("no-restricted-imports");
  });

  it("lets an app import one file of expo-notifications", async () => {
    const code = 'export { getPermissionsAsync } from "expo-notifications/build/NotificationPermissions";';
    expect(await ruleIdsFor(appConfig, appFile, code)).not.toContain("no-restricted-imports");
  });

  it("lets an app import one file of expo-router", async () => {
    const code = 'export { Link } from "expo-router/build/link/Link";';
    expect(await ruleIdsFor(appConfig, appFile, code)).not.toContain("no-restricted-imports");
  });

  it("rejects explicit any", async () => {
    expect(await ruleIdsFor(appConfig, appFile, "export const value: any = 1;")).toContain(
      "@typescript-eslint/no-explicit-any",
    );
  });
});

describe("services/edition stays clear of analytics", () => {
  it.each([
    ["analytics code by path", 'import { track } from "../../shared/analytics/track";'],
    ["an analytics package", 'import { track } from "@slowpaper/analytics";'],
    ["a vendor analytics package", 'import { track } from "@vendor/analytics-sdk";'],
    ["a product analytics client", 'import { PostHog } from "posthog-node";'],
    ["an app", 'import { thing } from "../../../apps/reader/thing";'],
    ["a spike", 'import { thing } from "../../../spikes/edition-spike/src/design/Tokens";'],
  ])("rejects importing %s", async (_case, code) => {
    expect(await ruleIdsFor(editionConfig, editionFile, code)).toContain("no-restricted-imports");
  });

  it.each([
    ["edition assembly", 'import { assembleEdition } from "@slowpaper/core";'],
    ["the database", 'import { openConfiguredDatabase } from "@slowpaper/db";'],
    ["a Node built-in", 'import { createServer } from "node:http";'],
  ])("lets it import %s", async (_case, code) => {
    expect(await ruleIdsFor(editionConfig, editionFile, code)).not.toContain("no-restricted-imports");
  });
});

describe("purity of packages/core", () => {
  it.each([
    ["the database package", 'import { thing } from "@slowpaper/db";'],
    ["a database driver", 'import postgres from "postgres";'],
    ["analytics code by path", 'import { track } from "../../shared/analytics/track";'],
    ["an analytics package", 'import { track } from "@slowpaper/analytics";'],
    ["a vendor analytics package", 'import { track } from "@vendor/analytics-sdk";'],
    ["a service package", 'import { runPass } from "@slowpaper/ingest";'],
    ["any other workspace package", 'import { palette } from "@slowpaper/ui";'],
    ["a service", 'import { thing } from "../../../services/edition/thing";'],
    ["a node: built-in", 'import { readFileSync } from "node:fs";'],
    ["a bare built-in", 'import { readFileSync } from "fs";'],
  ])("rejects importing %s", async (_case, code) => {
    expect(await ruleIdsFor(coreConfig, coreFile, code)).toContain("no-restricted-imports");
  });

  it("lets core import its own modules, even ones named like built-ins", async () => {
    const code = 'import { thing } from "./path.ts";';
    expect(await ruleIdsFor(coreConfig, coreFile, code)).not.toContain("no-restricted-imports");
  });

  it.each([
    ["reading the clock", "export const now = Date.now();", "no-restricted-properties"],
    ["randomness", "export const roll = Math.random();", "no-restricted-properties"],
    ["a date for now", "export const today = new Date();", "no-restricted-syntax"],
    ["the process", "export const env = process.env;", "no-restricted-globals"],
  ])("rejects %s", async (_case, code, rule) => {
    expect(await ruleIdsFor(coreConfig, coreFile, code)).toContain(rule);
  });

  it("allows a date built from a given time", async () => {
    const ids = await ruleIdsFor(coreConfig, coreFile, "export const epoch = new Date(0);");
    expect(ids).not.toContain("no-restricted-syntax");
  });

  it("lets tests use Node's test runner and the clock", async () => {
    const code = 'import { it } from "node:test";\nexport const started = Date.now();\nit("runs", () => undefined);';
    const ids = await ruleIdsFor(coreConfig, coreTestFile, code);
    expect(ids).not.toContain("no-restricted-imports");
    expect(ids).not.toContain("no-restricted-properties");
  });

  it("lets core's lint config import the shared config", async () => {
    const code = 'import base from "@slowpaper/config/eslint/base.js";\nexport default [...base];';
    expect(await ruleIdsFor(coreConfig, "packages/core/eslint.config.js", code)).not.toContain("no-restricted-imports");
  });

  it("still keeps apps and services out of core's tests", async () => {
    const code = 'import { thing } from "../../../services/edition/thing";';
    expect(await ruleIdsFor(coreConfig, coreTestFile, code)).toContain("no-restricted-imports");
  });
});
