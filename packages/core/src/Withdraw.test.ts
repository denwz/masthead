import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { assembleEdition } from "./Assemble.ts";
import { parseEditionBundle, toEditionBundle } from "./Bundle.ts";
import { layoutEdition } from "./Layout.ts";
import { parseStoryPool, storyPoolVersion } from "./Pool.ts";
import { article, paper, start, story } from "./testing/Builders.ts";
import { phonePage } from "./testing/Page.ts";
import { editionWithout, poolWithout } from "./Withdraw.ts";

const names = {
  "trusted-world": "Trusted World",
  "normal-world": "Normal World",
  "occasional-tech": "Occasional Tech",
  unassigned: "Unassigned",
};
const stories = [
  story("lead", [article({ id: "1", sourceId: "trusted-world", title: "Harbour reopens after the storm" })]),
  story("second", [article({ id: "2", sourceId: "normal-world", title: "Council agrees a new tram line" })]),
  story("third", [article({ id: "3", sourceId: "trusted-world", title: "Orchard festival draws a record crowd" })]),
  story("shared", [
    article({ id: "4", sourceId: "trusted-world", title: "Solar roofs for every school" }),
    article({ id: "5", sourceId: "occasional-tech", title: "Schools get solar roofs" }),
  ]),
];
const bundle = toEditionBundle(paper(), assembleEdition(paper(), stories, null, start), names);

describe("an Edition without a withdrawn source", () => {
  const without = editionWithout(bundle, new Set(["trusted-world"]));

  it("holds no story, name or rule of it, counts what is left and ranks the front page again", () => {
    assert.ok(JSON.stringify(bundle.edition.frontPage).includes("trusted-world"));
    assert.deepEqual(without.sources, { "normal-world": "Normal World" });
    assert.doesNotMatch(JSON.stringify(without), /Trusted World|Harbour|Orchard/);
    assert.equal(without.edition.storyCount, 1);
    assert.deepEqual(
      without.edition.frontPage.map((item) => [item.storyKey, item.reasons.at(-1)]),
      [["second", { kind: "front_page", rank: 1 }]],
    );
    assert.deepEqual(without.paper.rules?.sections[0]?.sourceIds, ["normal-world"]);
  });

  it("is still an Edition the app reads and lays out, also when nothing is left", () => {
    assert.deepEqual(parseEditionBundle(JSON.parse(JSON.stringify(without))), {
      ok: true,
      bundle: without,
      unknownReasons: [],
    });
    const empty = editionWithout(bundle, new Set(Object.keys(names)));
    assert.equal(empty.edition.storyCount, 0);
    assert.equal(layoutEdition(empty, phonePage).at(-1)?.kind, "end");
  });

  it("keeps a bundle from before the rules travelled with it without them", () => {
    const older = { ...bundle, paper: { ...bundle.paper, rules: null } };
    const written = parseEditionBundle(JSON.parse(JSON.stringify(editionWithout(older, new Set(["trusted-world"])))));
    assert.equal(written.ok && written.bundle.paper.rules, null);
    assert.equal(written.ok && written.bundle.edition.storyCount, 1);
  });
});

describe("a story pool without a withdrawn source", () => {
  it("keeps a Story others cover, and drops one that only the source covered", () => {
    const pool = {
      version: storyPoolVersion,
      date: "2027-03-27",
      cutoff: start,
      sources: names,
      stories,
      textsPath: null,
      declinedSites: [],
      noWholeStories: [],
      withdrawnFacts: [],
      sitesWithoutPictures: [],
      siteLists: null,
    } as const;
    const without = poolWithout(pool, new Set(["trusted-world"]));
    assert.deepEqual(
      without.stories.map((entry) => [entry.key, entry.articles.map((kept) => kept.id)]),
      [
        ["second", ["2"]],
        ["shared", ["5"]],
      ],
    );
    assert.equal("trusted-world" in without.sources, false);
    assert.equal(parseStoryPool(JSON.parse(JSON.stringify(without))).ok, true);
  });
});
