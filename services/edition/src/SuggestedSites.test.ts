import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { declinedSites, isDeclined, parseSiteLists } from "@slowpaper/core";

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

  it("name one publisher for one host, so that it has one vote for the main story", () => {
    const publisherAt = new Map<string, string>();
    for (const { url, publisher } of all) {
      const { hostname } = new URL(url);
      assert.equal(publisherAt.get(hostname) ?? publisher, publisher, hostname);
      publisherAt.set(hostname, publisher);
    }
  });
});
