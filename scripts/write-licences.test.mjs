import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const reader = new URL("../apps/reader/", import.meta.url);
const text = readFileSync(new URL("assets/licences.txt", reader), "utf8");
const { dependencies } = JSON.parse(readFileSync(new URL("package.json", reader), "utf8"));
const named = [...text.matchAll(/^# (.+)$/gm)].flatMap(([, names]) => names.split(", "));

describe("apps/reader/assets/licences.txt", () => {
  it("names every dependency the iOS app ships; if not, run node scripts/write-licences.mjs", () => {
    const onlyOnTheWeb = ["react-dom", "react-native-web"];
    const missing = Object.entries(dependencies)
      .filter(([name, version]) => !version.startsWith("workspace:") && !named.includes(name))
      .map(([name]) => name);
    assert.deepEqual(missing, onlyOnTheWeb);
  });

  it("names React Navigation, which Expo Router carries a copy of", () => {
    assert.ok(named.includes("React Navigation"));
    assert.match(text, /Copyright \(c\) 2017 React Navigation Contributors/);
  });

  it("holds the licence of each typeface", () => {
    for (const typeface of ["libre-franklin", "newsreader", "source-serif-4", "unifrakturmaguntia"]) {
      assert.ok(named.includes(`@expo-google-fonts/${typeface}`), typeface);
    }
    assert.equal(text.match(/SIL OPEN FONT LICENSE Version 1\.1/g).length, 4);
  });
});
