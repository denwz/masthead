import { describe, expect, it, jest } from "@jest/globals";
import { longestAddress } from "@slowpaper/core";
import { dayEdition, nightEdition } from "@slowpaper/ui";

import appConfig from "../../app.json";
import { parkedNow, parkedPages } from "./ParkedWords";
import { sharedStorage } from "./SharedInbox";

jest.mock("expo-file-system", () => ({}));

const { readFileSync } = jest.requireActual<{ readFileSync(file: string, encoding: "utf8"): string }>("node:fs");
const read = (name: string): string => readFileSync(name, "utf8");
const sheet = read("share-button/ShareViewController.swift");

/** The share button is a program of its own in Swift: what it has in common with the app stands in both. */
describe("the share button (spec 021, step 1)", () => {
  it("is in the app", () => {
    expect(appConfig.expo.plugins).toContain("./plugins/withShareButton");
  });

  it("leaves pages where the app looks for them", () => {
    for (const file of [
      "plugins/withShareButton.js",
      "share-button/Info.plist",
      "share-button/ShareButton.entitlements",
    ]) {
      expect(read(file)).toContain(sharedStorage);
    }
  });

  it("is printed in the app's colours", () => {
    for (const tone of ["paper", "ink", "muted", "accent"] as const) {
      const [day, night] = [dayEdition[tone], nightEdition[tone]].map((colour) => colour.replace("#", "0x"));
      expect(sheet).toContain(`let ${tone} = colour(day: ${day}, night: ${night})`);
    }
  });

  it("says the same as the app", () => {
    expect(sheet).toContain(`"${parkedNow}"`);
    expect(sheet).toContain(`under ${parkedPages}.`);
  });

  it("refuses an address that the app would refuse", () => {
    expect(read("share-button/SharedPage.swift")).toContain(`longestAddress = ${longestAddress}\n`);
  });
});
