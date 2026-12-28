import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { assembleEdition } from "./Assemble.ts";
import { itemsOf, parseEditionBundle, toEditionBundle } from "./Bundle.ts";
import { clusterArticles } from "./Clustering.ts";
import type { Article } from "./Domain.ts";
import { editPaper, ownPaperId } from "./OwnPaper.ts";
import { parseStoryPool, printOwnEdition, storyPoolVersion, type StoryPool } from "./Pool.ts";
import { feedSourceId } from "./ReaderFeeds.ts";
import { indexStoriesBySource, storiesForPaper } from "./StoryIndex.ts";
import { article, hour, paper, start } from "./testing/Builders.ts";

const names: Record<string, string> = {
  "trusted-world": "Trusted World",
  "normal-world": "Normal World",
  "occasional-tech": "Occasional Tech",
  unassigned: "Unassigned",
  elsewhere: "Elsewhere",
};

const articles: Article[] = [
  article({
    id: "a1",
    sourceId: "trusted-world",
    title: "Harbour reopens after the storm",
    publishedAt: start - 2 * hour,
  }),
  article({ id: "a2", sourceId: "normal-world", title: "Harbour reopens after storm", publishedAt: start - 3 * hour }),
  article({
    id: "a3",
    sourceId: "occasional-tech",
    title: "Solar panels on every school roof",
    publishedAt: start - 5 * hour,
  }),
  article({
    id: "a4",
    sourceId: "unassigned",
    title: "Solar farm approved for the valley",
    publishedAt: start - 4 * hour,
  }),
  article({ id: "a5", sourceId: "elsewhere", title: "A source no Paper here reads", publishedAt: start - hour }),
  article({ id: "a6", sourceId: "normal-world", title: "Transfer rumours swirl again", publishedAt: start - hour }),
].map((entry) => ({ ...entry, firstSeenAt: entry.publishedAt }));

const pool: StoryPool = {
  version: storyPoolVersion,
  date: "2026-12-20",
  cutoff: start,
  sources: names,
  stories: clusterArticles(articles, []),
  textsPath: "papers/full-texts/2026-12-20T06Z-pool.json",
  declinedSites: ["courier.example"],
};

const own = editPaper(
  editPaper(paper({ id: ownPaperId }), { kind: "addSectionWord", sectionId: "tech", word: "solar" }),
  { kind: "leaveOutWord", word: "transfer rumours" },
);

describe("printOwnEdition", () => {
  it("prints the same Edition the server would, from the same Paper and the same articles", () => {
    const serverStories = storiesForPaper(indexStoriesBySource(clusterArticles(articles, [])), own);
    const server = toEditionBundle(own, assembleEdition(own, serverStories, null, start), names);
    assert.deepEqual(printOwnEdition(own, pool, null), { ...server, textsPath: pool.textsPath });
  });

  it("follows the reader's rules: a word a Section looks for, and a word left out", () => {
    const printed = printOwnEdition(own, pool, null);
    const titles = [...printed.edition.frontPage, ...printed.edition.sections.flatMap((section) => section.items)].map(
      (item) => item.article.title,
    );
    assert.equal(
      titles.some((title) => title.startsWith("Transfer")),
      false,
    );
    assert.equal(
      titles.some((title) => title.startsWith("A source no Paper")),
      false,
    );
    assert.ok(titles.includes("Solar farm approved for the valley"));
  });

  it("leaves out a source the pool no longer names, instead of failing", () => {
    const withRetired = editPaper(own, { kind: "addSource", sectionId: "quiet", sourceId: "retired" });
    const printed = printOwnEdition(withRetired, pool, null);
    assert.equal(
      printed.paper.rules?.sources.some((source) => source.sourceId === "retired"),
      false,
    );
  });

  it("starts where the reader's last Edition ended, and ignores another Paper's", () => {
    const yesterday = printOwnEdition(own, { ...pool, cutoff: start - 4.5 * hour }, null).edition;
    const today = printOwnEdition(own, pool, yesterday);
    assert.equal(today.edition.windowStart, yesterday.cutoff);
    const another = printOwnEdition(own, pool, { ...yesterday, paperId: "morning-brief" });
    assert.equal(another.edition.windowStart, start - 24 * hour);
  });
});

describe("filling the reader's own Paper", () => {
  it("fills it with what none of the reader's last Editions printed, as the server fills a Paper", () => {
    const tomorrow = { ...pool, cutoff: start + 24 * hour };
    const nothing = printOwnEdition(own, { ...pool, stories: [] }, null).edition;
    const everything = printOwnEdition(own, pool, null).edition;
    const titlesOf = (earlier: (typeof nothing)[]): string[] =>
      itemsOf(printOwnEdition(own, tomorrow, nothing, earlier).edition).map((item) => item.article.title);
    assert.ok(titlesOf([]).includes("Solar farm approved for the valley"));
    assert.deepEqual(titlesOf([everything]), []);
  });
});

describe("printing with the reader's own feeds", () => {
  const feed = { url: "https://feeds.nos.example/nieuws", name: "NOS", language: "nl" };
  const nos = feedSourceId(feed.url);
  const withFeed = editPaper(own, { kind: "addFeed", sectionId: "world", feed });
  const entry = article({ id: "own-1", sourceId: nos, title: "Haven weer open", publishedAt: start - hour });

  it("prints their stories under the name the reader's Paper has for them", () => {
    const printed = printOwnEdition(withFeed, pool, null, [], { articles: [entry], missing: {} });
    assert.ok(itemsOf(printed.edition).some((item) => item.article.id === "own-1"));
    assert.equal(printed.sources[nos], "NOS");
    assert.deepEqual(
      printed.paper.rules?.sources.find((source) => source.sourceId === nos),
      { sourceId: nos, name: "NOS", trust: "normal", feed: { language: "nl", missing: null } },
    );
    assert.deepEqual(parseEditionBundle(JSON.parse(JSON.stringify(printed))), {
      ok: true,
      bundle: printed,
      unknownReasons: [],
    });
  });

  it("says why today's paper has nothing from one, and otherwise prints as without it", () => {
    const printed = printOwnEdition(withFeed, pool, null, [], { articles: [], missing: { [nos]: "noAnswer" } });
    assert.deepEqual(printed.edition, printOwnEdition(own, pool, null).edition);
    assert.deepEqual(printed.paper.rules?.sources.find((source) => source.sourceId === nos)?.feed, {
      language: "nl",
      missing: "noAnswer",
    });
  });
});

describe("parseStoryPool", () => {
  const json = JSON.parse(JSON.stringify(pool)) as Record<string, unknown>;

  it("reads a pool back as it was written", () => {
    assert.deepEqual(parseStoryPool(json), { ok: true, pool });
  });

  it("reads a pool from before it named the sites that asked us to stop", () => {
    const { declinedSites: _sites, ...before } = json;
    assert.deepEqual(parseStoryPool(before), { ok: true, pool: { ...pool, declinedSites: [] } });
    assert.deepEqual(parseStoryPool({ ...json, declinedSites: [3] }), {
      ok: false,
      reason: "pool.declinedSites[0] is not text",
    });
  });

  it("refuses another version, a source without a name and a story without articles", () => {
    assert.deepEqual(parseStoryPool({ ...json, version: 2 }), { ok: false, reason: "pool.version is not 1" });
    assert.deepEqual(parseStoryPool({ ...json, sources: { x: 3 } }), {
      ok: false,
      reason: "pool.sources.x is not text",
    });
    assert.deepEqual(parseStoryPool({ ...json, stories: [{ key: "k", articles: [] }] }), {
      ok: false,
      reason: "pool.stories[0].articles is empty",
    });
    assert.equal(parseStoryPool(null).ok, false);
  });
});
