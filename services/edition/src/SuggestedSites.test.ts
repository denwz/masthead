import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  declinedSites,
  isDeclined,
  noWholeStories,
  parseSiteLists,
  sitesWithoutPictures,
  sourceNames,
} from "@slowpaper/core";

import { suggestedSites } from "./SuggestedSites.ts";

describe("the sites we suggest (spec 022)", () => {
  const lists = Object.entries(suggestedSites.countries);
  const all = lists.flatMap(([, sites]) => sites);

  it("say all that a row needs, in a form the phone can read", () => {
    const lists = { ...suggestedSites, name: "test" };
    assert.deepEqual(parseSiteLists(JSON.parse(JSON.stringify(lists))), { ok: true, lists });
    for (const { name, url, language, termsRead } of all) {
      assert.equal(new URL(url).protocol, "https:", name);
      assert.match(language, /^[a-z]{2}$/, name);
      assert.match(termsRead, /^20\d{2}-[01]\d-[0-3]\d$/, name);
    }
  });

  it("are at most eight for a country, of which at most three are ticked, and none of the small ones", () => {
    for (const [country, sites] of lists) {
      assert.match(country, /^[A-Z]{2}$/);
      assert.ok(sites.filter((site) => !site.small).length <= 8, country);
      assert.ok(sites.filter((site) => site.ticked).length <= 3, country);
      assert.ok(!sites.some((site) => site.small && site.ticked), country);
    }
  });

  it("stand there once, and never when their publisher asked us to stop", () => {
    assert.equal(new Set(all.map((site) => site.url)).size, all.length);
    assert.deepEqual(
      all.filter((site) => isDeclined(site.url, declinedSites)),
      [],
    );
  });

  it("print without pictures, or never whole, where a list of ours says so", () => {
    const namesOn = (sites: readonly string[]): string[] =>
      all.filter((site) => isDeclined(site.url, sites)).map((site) => site.name);
    assert.deepEqual(namesOn(sitesWithoutPictures), ["ProPublica", "The City Reporter", "Voice of San Diego"]);
    assert.deepEqual(namesOn(noWholeStories), [
      "bianet",
      "VTDigger",
      "ProPublica",
      "The City Reporter",
      "Voice of San Diego",
    ]);
  });

  it("name one publisher for one host, so that it has one vote for the main story", () => {
    const publisherAt = new Map<string, string>();
    for (const { url, publisher } of all) {
      const { hostname } = new URL(url);
      assert.equal(publisherAt.get(hostname) ?? publisher, publisher, hostname);
      publisherAt.set(hostname, publisher);
    }
  });

  it("spell a publisher as our own sources do, so that it doesn't count as two", () => {
    const lettersOf = (name: string): string => name.toLowerCase().replace(/^the |[^\p{L}\p{N}]/gu, "");
    const ours = Object.values(sourceNames).map((name) => name.replace(/ \([^)]*\)$/, ""));
    for (const { name, publisher } of all) {
      const same = ours.filter((our) => [name, publisher].some((given) => lettersOf(given) === lettersOf(our)));
      assert.ok(
        same.every((our) => our === publisher),
        `${name} is ${same[0]} among our own sources`,
      );
    }
  });
});
