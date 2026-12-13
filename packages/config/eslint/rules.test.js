const path = require("node:path");
const { describe, expect, it } = require("@jest/globals");
const { ESLint } = require("eslint");

const base = require("./base");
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

const appConfig = [...base, ...styles];
const packageConfig = [...base, ...packageBoundaries];
const appFile = "apps/reader/features/example/Example.tsx";
const packageFile = "packages/ui/src/Example.tsx";
const serviceConfig = [...base, ...serviceBoundaries];
const serviceFile = "services/ingest/src/Example.ts";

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
    const code = 'import { thing } from "@masthead/db";';
    expect(await ruleIdsFor(serviceConfig, serviceFile, code)).not.toContain("no-restricted-imports");
  });

  it("rejects an app importing from a spike", async () => {
    const code = 'import { thing } from "../../../../spikes/edition-spike/src/design/Tokens";';
    expect(await ruleIdsFor(appConfig, appFile, code)).toContain("no-restricted-imports");
  });

  it("rejects explicit any", async () => {
    expect(await ruleIdsFor(appConfig, appFile, "export const value: any = 1;")).toContain(
      "@typescript-eslint/no-explicit-any",
    );
  });
});
