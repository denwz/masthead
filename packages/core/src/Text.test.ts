import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { containsPhrase, hamming, isUsableStandfirst, jaccard, simhash, terms } from "./Text.ts";

describe("terms", () => {
  it("keeps the significant words, lowercased, without punctuation or stopwords", () => {
    assert.deepEqual([...terms("The Harbour reopens after the storm: boats return!")].sort(), [
      "boat",
      "harbour",
      "reopen",
      "return",
      "storm",
    ]);
  });

  it("drops very short tokens and keeps numbers and accented letters", () => {
    assert.deepEqual([...terms("EU to cut 2027 tariffs in Zürich")].sort(), ["2027", "cut", "tariff", "zürich"]);
  });

  it("folds simple plurals and leaves double s alone", () => {
    assert.deepEqual([...terms("Ministers address storms")].sort(), ["address", "minister", "storm"]);
  });

  it("is empty for text with no significant words", () => {
    assert.equal(terms("It is in the of").size, 0);
  });
});

describe("simhash", () => {
  const story = "Fishing boats returned to the inner harbour on Sunday, eight weeks after the October storm closed it";

  it("gives identical text the same fingerprint", () => {
    assert.deepEqual(simhash(story), simhash(story));
    assert.equal(hamming(simhash(story), simhash(story)), 0);
  });

  it("keeps near-identical text close and different text far", () => {
    const nearly = simhash(`${story}.`.replace("Sunday", "Sunday morning"));
    const different = simhash(
      "The central bank raised interest rates by a quarter point to slow inflation in the spring",
    );
    assert.ok(hamming(simhash(story), nearly) <= 6);
    assert.ok(hamming(simhash(story), different) > 12);
  });

  it("is a pair of unsigned 32-bit halves", () => {
    for (const half of simhash(story)) {
      assert.ok(Number.isInteger(half) && half >= 0 && half < 2 ** 32);
    }
    assert.deepEqual(simhash(""), [0, 0]);
  });
});

describe("jaccard", () => {
  it("is the shared share of two term sets", () => {
    assert.equal(jaccard(new Set(["a", "b", "c"]), new Set(["b", "c", "d"])), 0.5);
    assert.equal(jaccard(new Set(["a"]), new Set(["b"])), 0);
    assert.equal(jaccard(new Set(), new Set()), 0);
  });
});

describe("usable standfirst", () => {
  const title = "Harbour reopens after storm repairs";
  const standfirst = "Fishing boats returned to the inner harbour on Sunday, eight weeks after the storm closed it.";

  it("needs 80 characters", () => {
    assert.equal(isUsableStandfirst({ title, standfirst: "x".repeat(80), excerptTruncated: false }), true);
    assert.equal(isUsableStandfirst({ title, standfirst: "x".repeat(79), excerptTruncated: false }), false);
  });

  it("is not missing, not the headline again and not cut short", () => {
    assert.equal(isUsableStandfirst({ title, standfirst: null, excerptTruncated: false }), false);
    assert.equal(isUsableStandfirst({ title, standfirst, excerptTruncated: true }), false);
    const long = "y".repeat(90);
    assert.equal(isUsableStandfirst({ title: long, standfirst: long.toUpperCase(), excerptTruncated: false }), false);
    assert.equal(isUsableStandfirst({ title, standfirst, excerptTruncated: false }), true);
  });
});

describe("containsPhrase", () => {
  it("matches whole words, ignoring case and simple plurals", () => {
    assert.equal(containsPhrase("Elections called in Varnia", "election"), true);
    assert.equal(containsPhrase("A new tram line", "Tram Line"), true);
    assert.equal(containsPhrase("Trains delayed by rain", "rain"), true);
    assert.equal(containsPhrase("Trains delayed", "rain"), false);
    assert.equal(containsPhrase("Line of trams", "tram line"), false);
  });

  it("keeps short words such as AI", () => {
    assert.equal(containsPhrase("New AI rules agreed", "AI"), true);
  });

  it("never matches an empty phrase", () => {
    assert.equal(containsPhrase("Anything at all", " ... "), false);
  });
});
