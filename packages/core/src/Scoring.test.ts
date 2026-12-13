import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { constants } from "./Constants.ts";
import { type StoryFactors, scoreStory } from "./Scoring.ts";
import { hour, start } from "./testing/Builders.ts";

const cutoff = start;
const plain: StoryFactors = { via: "source", trust: "normal", newestPublishedAt: cutoff, sources: 1 };

function ranked(variants: StoryFactors[]): number[] {
  return variants.map((factors) => scoreStory(factors, cutoff));
}

describe("scoreStory", () => {
  it("ranks by trust when only trust differs", () => {
    const [trusted, normal, occasional] = ranked([
      { ...plain, trust: "trusted" },
      plain,
      { ...plain, trust: "occasional" },
    ]);
    assert.ok(trusted! > normal! && normal! > occasional!);
  });

  it("halves the score every half-life before the cutoff", () => {
    const [fresh, older] = ranked([plain, { ...plain, newestPublishedAt: cutoff - constants.recencyHalfLifeMs }]);
    assert.equal(older, fresh! / 2);
  });

  it("does not reward an article dated after the cutoff", () => {
    assert.deepEqual(ranked([{ ...plain, newestPublishedAt: cutoff + hour }]), ranked([plain]));
  });

  it("ranks broader coverage higher, by 1 + log2 of the sources", () => {
    const [one, two, four] = ranked([plain, { ...plain, sources: 2 }, { ...plain, sources: 4 }]);
    assert.deepEqual([one, two, four], [1, 2, 3]);
  });

  it("ranks a source match above a keyword match", () => {
    const [bySource, byKeyword] = ranked([plain, { ...plain, via: "keyword" }]);
    assert.equal(bySource, constants.sectionMatch.source);
    assert.equal(byKeyword, constants.sectionMatch.keyword);
  });

  it("multiplies the four factors from the one table", () => {
    const factors: StoryFactors = {
      via: "keyword",
      trust: "trusted",
      newestPublishedAt: cutoff - 2 * constants.recencyHalfLifeMs,
      sources: 2,
    };
    const expected = constants.sectionMatch.keyword * constants.trust.trusted * 0.25 * 2;
    assert.equal(scoreStory(factors, cutoff), expected);
  });
});
