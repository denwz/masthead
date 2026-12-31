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

  it("lets the shared page show around its sheet", () => {
    expect(read("share-button/Info.plist")).toMatch(
      /<key>NSExtensionShareWantsFullScreenPresentation<\/key>\s*<true\/>/,
    );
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

/** The script Safari runs in the shared page, in a page with these tags. */
describe("what Safari reads in the page", () => {
  type Tags = Record<string, string>;
  type Words = { url: string; title: string; summary: string };

  function reading(url: string, title: string, tags: Tags, canonical?: string): Words {
    const page = {
      URL: url,
      title,
      querySelector: (selector: string) => {
        if (selector.startsWith("link")) {
          return canonical === undefined ? null : { href: canonical };
        }
        const content = tags[/"([^"]+)"/.exec(selector)?.[1] ?? ""];
        return content === undefined ? null : { content };
      },
    };
    const run = new Function("document", `${read("share-button/SharedPage.js")}; return ExtensionPreprocessingJS.run;`);
    let words: Words | undefined;
    run(page)({ completionFunction: (given: Words) => (words = given) });
    return words as Words;
  }

  const tags = { "og:title": " Tides ", "og:description": "Why they turn.", description: "For searches" };
  const story = "https://www.courier.example/tides?id=1";

  it("is the page's title for sharing and the publisher's line, when they are about this page", () => {
    const words = { url: `${story}&from=mail`, title: "Tides", summary: "Why they turn." };
    expect(reading(words.url, "Tides | Courier", tags, story)).toEqual(words);
    expect(reading(words.url, "Tides | Courier", { ...tags, "og:url": "/tides/?id=1" })).toEqual(words);
  });

  it.each([
    ["the page before", { ...tags, "og:url": story }, "https://www.courier.example/tides?id=2"],
    ["the page before, in one of the two", { ...tags, "og:url": story }, story],
    ["no page they name", tags, undefined],
    ["something that is no address", { ...tags, "og:url": "https://" }, undefined],
  ])("leaves out tags about %s", (_what, given, canonical) => {
    const url = "https://www.courier.example/tides?id=2";
    expect(reading(url, "Storms", given, canonical)).toEqual({ url, title: "Storms", summary: "" });
  });
});
