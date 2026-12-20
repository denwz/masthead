import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { starterPapers as starterPaperDefinitions } from "@slowpaper/core";
import { licenceModes } from "@slowpaper/db";

import { starterPapers } from "../src/Catalogue.ts";
import { seedSources } from "./Sources.ts";

/** Spec 002 decision 6: the permitted catalogue gives every Starter Paper at least four sources. */
const fewestSourcesPerPaper = 4;

function isHttps(value: string): boolean {
  return URL.canParse(value) && new URL(value).protocol === "https:";
}

describe("seed catalogue", () => {
  it("gives every source the fields the database needs, with https links", () => {
    for (const entry of seedSources) {
      assert.match(entry.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${entry.id}: id`);
      assert.ok(entry.publisher.trim().length > 0, `${entry.id}: publisher`);
      assert.ok(isHttps(entry.homepage), `${entry.id}: homepage`);
      assert.ok(isHttps(entry.feedUrl), `${entry.id}: feed URL`);
      assert.ok(isHttps(entry.licenceEvidence), `${entry.id}: licence evidence`);
      assert.ok(entry.papers.length > 0, `${entry.id}: papers`);
      assert.equal(entry.language, "en", `${entry.id}: language`);
      assert.ok((licenceModes as readonly string[]).includes(entry.licenceMode), `${entry.id}: licence mode`);
    }
  });

  it("has unique ids and feed URLs", () => {
    assert.equal(new Set(seedSources.map((entry) => entry.id)).size, seedSources.length);
    assert.equal(new Set(seedSources.map((entry) => entry.feedUrl)).size, seedSources.length);
  });

  it(`gives each Starter Paper at least ${fewestSourcesPerPaper} sources`, () => {
    for (const paper of starterPapers) {
      const count = seedSources.filter((entry) => entry.papers.includes(paper)).length;
      assert.ok(count >= fewestSourcesPerPaper, `${paper} has ${count}`);
    }
  });
});

describe("the Starter Paper definitions in packages/core", () => {
  it("draw only on sources in the seed catalogue (spec 007)", () => {
    const catalogue = new Set(seedSources.map((source) => source.id));
    for (const paper of starterPaperDefinitions) {
      for (const section of paper.sections) {
        for (const sourceId of section.sourceIds) {
          assert.ok(catalogue.has(sourceId), `${paper.id}/${section.id}: ${sourceId}`);
        }
      }
    }
  });
});
