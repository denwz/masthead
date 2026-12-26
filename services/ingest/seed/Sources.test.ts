import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { sourceNames, starterPapers as starterPaperDefinitions, withdrawnSources } from "@slowpaper/core";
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

  it("gives every source the name that the app carries for it (packages/core/src/SourceNames.ts)", () => {
    for (const { id, publisher } of seedSources) {
      assert.equal(sourceNames[id], publisher, `${id}: name in the app`);
    }
  });

  it("leaves Astronomy Picture of the Day out of NASA's feed, and nothing else (spec 002, decision 8)", () => {
    const { leavesOut } = seedSources.find((entry) => entry.id === "nasa") ?? {};
    assert.ok(leavesOut);
    const picture = "https://science.nasa.gov/image-article/apod-2026-december-19-pinhole-panorama-solargraph/";
    const olderPicture =
      "https://science.nasa.gov/image-article/apod/apod-2026-december-14-wings-of-the-seagull-nebula/";
    for (const value of ["APOD: 2026 December 19 – Pinhole Panorama Solargraph", picture, olderPicture]) {
      assert.match(value, leavesOut);
    }
    for (const value of [
      "Space Out in the Large Magellanic Cloud",
      "https://www.nasa.gov/image-article/space-out-in-the-large-magellanic-cloud/",
      "https://science.nasa.gov/missions/hubble/nasas-hubble-telescope-spots-host-star-stripping-planets-atmosphere/",
    ]) {
      assert.doesNotMatch(value, leavesOut);
    }
  });

  it("leaves the French stories out of The Conversation's Africa feed, and keeps the English (spec 015)", () => {
    const { leavesOut } = seedSources.find((entry) => entry.id === "conversation-africa") ?? {};
    assert.ok(leavesOut);
    for (const value of [
      "Élevage ovin en Afrique : pourquoi le choix des animaux reproducteurs est essentiel",
      "Ebola de Bundibugyo : trois vaccins candidats face à une épidémie sans précédent",
      "Pourrait-elle être habitable\u00a0?",
    ]) {
      assert.match(value, leavesOut);
    }
    for (const value of [
      "Benin’s 12 native palms have 246 uses. First-ever inventory shows some face threat of extinction",
      "Can 2Baba still surprise? The Nigerian star’s first album in six years mostly plays it safe",
      "Carnival Calabar: the history, bands and politics of Nigeria’s Christmas festival",
    ]) {
      assert.doesNotMatch(value, leavesOut);
    }
  });

  it("keeps only the stories of The Conversation's AI topic that mention AI (spec 015)", () => {
    const { keepsOnly } = seedSources.find((entry) => entry.id === "conversation-ai") ?? {};
    assert.ok(keepsOnly);
    for (const value of ["What AI means for exams", "A chatbot is not your doctor", "How algorithms set your rent"]) {
      assert.match(value, keepsOnly);
    }
    for (const value of ["Dinosaurs: the best of 2026 research", "Rain is said to fall on the plain"]) {
      assert.doesNotMatch(value, keepsOnly);
    }
  });

  it("goes without the pictures of Wikimedia's blog, and of no other source (spec 002, decision 9)", () => {
    const without = seedSources.filter((entry) => entry.withoutPictures).map((entry) => entry.id);
    assert.deepEqual(without, ["wikimedia-diff"]);
  });

  it("treats only the National Archives' items as archive records (spec 002, decision 11)", () => {
    const archives = seedSources.filter((entry) => entry.archiveRecords).map((entry) => entry.id);
    assert.deepEqual(archives, ["nara-todays-document"]);
  });

  it("allows whole stories from the five sources Deniz approved, each with its licence (spec 014)", () => {
    const allowed = seedSources.filter((entry) => entry.licenceMode === "feed_full_text").map((entry) => entry.id);
    assert.deepEqual(allowed.sort(), ["eff", "futurity", "nara-todays-document", "nasa", "wikimedia-diff"]);
    for (const entry of seedSources) {
      assert.equal(entry.fullText !== undefined, entry.licenceMode === "feed_full_text", entry.id);
      assert.ok(entry.fullText === undefined || isHttps(entry.fullText.licence.url), `${entry.id}: licence link`);
    }
  });

  it("takes no whole story by a guest author of EFF, whose licence covers its own work only", () => {
    const notBy = seedSources.find((entry) => entry.id === "eff")?.fullText?.notBy;
    assert.match("Guest Author", notBy ?? /$^/);
    assert.doesNotMatch("Cindy Cohn", notBy ?? /$^/);
  });

  it("lists no source whose publisher asked us to stop (spec 015)", () => {
    const listed = seedSources.map((entry) => entry.id);
    assert.deepEqual(
      withdrawnSources.filter((id) => listed.includes(id)),
      [],
    );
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
