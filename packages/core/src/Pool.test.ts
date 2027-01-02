import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { assembleEdition } from "./Assemble.ts";
import { itemsOf, parseEditionBundle, toEditionBundle } from "./Bundle.ts";
import { clusterArticles } from "./Clustering.ts";
import { noWholeStories } from "./DeclinedSites.ts";
import { withdrawnFacts } from "./DidYouKnow.ts";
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
  noWholeStories: ["gazette.example"],
  withdrawnFacts: ["a-wrong-fact"],
  sitesWithoutPictures: [],
  siteLists: "1f2e3d",
};

const own = editPaper(
  editPaper(paper({ id: ownPaperId }), { kind: "addSectionWord", sectionId: "tech", word: "solar" }),
  { kind: "leaveOutWord", word: "transfer rumours" },
);

describe("printOwnEdition", () => {
  it("prints the same Edition the server would, from the same Paper and the same articles", () => {
    const serverStories = storiesForPaper(indexStoriesBySource(clusterArticles(articles, [])), own);
    const server = toEditionBundle(own, assembleEdition(own, serverStories, null, start), names);
    const { textsPath, noWholeStories, withdrawnFacts } = pool;
    const expected = { ...server, textsPath, noWholeStories, withdrawnFacts };
    assert.deepEqual(printOwnEdition(own, pool, null), expected);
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

describe("printing with sites we suggested (spec 022)", () => {
  const sites = ["one", "two", "three"].map((name) => ({
    url: `https://${name}.example/rss`,
    name,
    language: "en" as string | null,
    suggested: true as const,
  }));
  const [one, two, three] = sites.map((site) => feedSourceId(site.url)) as [string, string, string];
  const ticked = sites.reduce((edited, feed) => editPaper(edited, { kind: "addFeed", sectionId: "world", feed }), own);
  const told = (id: string, sourceId: string, title: string, overrides: Partial<Article> = {}): Article =>
    article({
      id,
      sourceId,
      title,
      canonicalUrl: `https://${sourceId.slice(13, -4)}/${id}`,
      standfirst: "The harbour master closed the port on Thursday night.",
      publishedAt: start - 6 * hour,
      ...overrides,
    });
  /** The day's pool without the harbour, which two of its publishers have. */
  const quiet = { ...pool, stories: pool.stories.filter((entry) => entry.articles.length === 1) };
  const newest = told("newest", one, "Striker signs a new contract", { standfirst: null, publishedAt: start - hour });
  const sinking = [
    told("f1", two, "Ferry Halcyon sinks outside Norwick harbour"),
    told("f2", three, "Passengers saved as ferry Halcyon sinks near Norwick"),
  ];
  const print = (articles: Article[], previous: Parameters<typeof printOwnEdition>[2] = null, from = ticked) =>
    printOwnEdition(from, quiet, previous, [], { articles, missing: {} });

  it("leads with the event most publishers have, once, and says who else has it", () => {
    const { edition } = print([newest, ...sinking]);
    const [lead] = edition.frontPage;
    assert.ok(["f1", "f2"].includes(lead?.article.id as string));
    assert.deepEqual(
      lead?.reasons.find((reason) => reason.kind === "event"),
      { kind: "event", alsoIn: [lead?.article.id === "f1" ? three : two], leads: true },
    );
    assert.equal(itemsOf(edition).filter((item) => ["f1", "f2"].includes(item.article.id)).length, 1);
  });

  it("joins an event that one of our own sources has too", () => {
    const ours = article({
      id: "ours",
      sourceId: "normal-world",
      title: "Ferry Halcyon sinks off Norwick; harbour closed",
      standfirst: "The harbour master closed the port on Thursday night.",
      publishedAt: start - 5 * hour,
      firstSeenAt: start - 5 * hour,
    });
    const withOurs = { ...quiet, stories: [...quiet.stories, { key: "ours", articles: [ours] }] };
    const { edition } = printOwnEdition(ticked, withOurs, null, [], { articles: sinking, missing: {} });
    const event = edition.frontPage[0]?.reasons.find((reason) => reason.kind === "event");
    assert.equal(event?.alsoIn.length, 2);
  });

  it("counts two feeds of one publisher once, and gives them two places together", () => {
    const sameSite = (entry: Article): Article => ({ ...entry, canonicalUrl: `https://news.example/${entry.id}` });
    const both = print([newest, ...sinking].map(sameSite));
    assert.ok(itemsOf(both.edition).every((item) => item.reasons.every((reason) => reason.kind !== "event")));
    assert.equal(itemsOf(both.edition).filter((item) => item.article.sourceId.startsWith("feed:")).length, 2);
  });

  it("counts the sites of one publisher once by its name, also at two addresses", () => {
    const [first, second, third] = sites as [(typeof sites)[number], (typeof sites)[number], (typeof sites)[number]];
    const from = [first, { ...second, publisher: "Halcyon Media" }, { ...third, publisher: "Halcyon Media" }].reduce(
      (edited, feed) => editPaper(edited, { kind: "addFeed", sectionId: "world", feed }),
      own,
    );
    const [lead] = print([newest, ...sinking], null, from).edition.frontPage;
    assert.ok(lead?.reasons.every((reason) => reason.kind !== "event"));
  });

  it("prints at most two stories of a site, also when places stay empty", () => {
    const many = ["Alpha", "Bravo", "Charlie", "Delta"].map((word) => told(word, one, word, { standfirst: null }));
    const { edition } = printOwnEdition(ticked, { ...pool, stories: [] }, null, [], { articles: many, missing: {} });
    assert.equal(itemsOf(edition).length, 2);
  });

  it("takes no place from a feed the reader typed in, also when both are one publisher's", () => {
    const [first, second, third] = sites as [(typeof sites)[number], (typeof sites)[number], (typeof sites)[number]];
    const typedIn = ({ url, name, language }: (typeof sites)[number]) => ({ url, name, language });
    const mixed = [typedIn(first), second, typedIn(third)].reduce(
      (edited, feed) => editPaper(edited, { kind: "addFeed", sectionId: "world", feed }),
      editPaper(own, { kind: "setBudget", sectionId: "world", budget: 4 }),
    );
    const twoFrom = (sourceId: string, host: string, publishedAt: number): Article[] =>
      ["Alpha", "Bravo"].map((word) =>
        told(`${sourceId}-${word}`, sourceId, `${word} ${sourceId}`, {
          canonicalUrl: `https://${host}/${sourceId}-${word}`,
          standfirst: null,
          publishedAt,
        }),
      );
    const articles = [
      ...twoFrom(two, "news.example", start - hour),
      ...twoFrom(one, "news.example", start - 5 * hour),
      ...twoFrom(three, "other.example", start - 7 * hour),
    ];
    const { edition } = printOwnEdition(mixed, { ...pool, stories: [] }, null, [], { articles, missing: {} });
    assert.equal(itemsOf(edition).filter((item) => item.article.sourceId === one).length, 2);
  });

  it("holds a capped publisher to its limit, also when its stories open at two hosts", () => {
    const many = [one, two].flatMap((sourceId, index) =>
      ["Alpha", "Bravo"].map((word) =>
        told(`${sourceId}-${word}`, sourceId, `${word} ${sourceId}`, {
          standfirst: null,
          canonicalUrl: `https://${["uk", "nl"][index]}.theconversation.com/${sourceId}-${word}`,
        }),
      ),
    );
    const { edition } = printOwnEdition(ticked, { ...pool, stories: [] }, null, [], { articles: many, missing: {} });
    assert.equal(itemsOf(edition).length, 2);
  });

  it("shortens a suggested site's summary, and nothing of a site the reader typed in", () => {
    const long = `${"The ferry left at noon and never arrived. ".repeat(12)}`.trim();
    const story = [told("f1", one, "Ferry Halcyon sinks", { standfirst: long })];
    const { suggested: _suggested, ...typed } = sites[0] as (typeof sites)[number];
    const byHand = editPaper(own, { kind: "addFeed", sectionId: "world", feed: typed });
    const summary = (from: typeof own): string | null | undefined =>
      itemsOf(print(story, null, from).edition).find((item) => item.article.id === "f1")?.article.standfirst;
    assert.ok((summary(ticked) as string).length <= 300);
    assert.ok((summary(ticked) as string).endsWith("arrived."));
    assert.equal(summary(byHand), long);
  });

  it("names the other publishers, also when the first one's places are taken", () => {
    const trusting = [two, one, three].reduce(
      (edited, sourceId, index) =>
        editPaper(edited, { kind: "setTrust", sourceId, trust: index === 0 ? "trusted" : "normal" }),
      ticked,
    );
    const event = (id: string, name: string): Article[] =>
      [two, three].map((sourceId) =>
        told(`${id}-${sourceId === two ? "two" : "three"}`, sourceId, `${name} opens in Norwick after long delay`, {
          standfirst: `Visitors to the new ${name} came from all over Norwick, organisers said.`,
        }),
      );
    const articles = [...event("a", "Aquarium"), ...event("b", "Planetarium"), ...event("c", "Velodrome")];
    const items = itemsOf(print(articles, null, trusting).edition);
    assert.ok(items.some((item) => item.article.sourceId === three));
    for (const item of items) {
      const reason = item.reasons.find((entry) => entry.kind === "event");
      assert.equal(reason?.alsoIn.includes(item.article.sourceId) ?? false, false);
    }
  });

  it("doesn't print yesterday's event again from another publisher", () => {
    const [first, second] = sinking as [Article, Article];
    const yesterday = { ...print([first]).edition, cutoff: start - 12 * hour };
    const old = { ...second, firstSeenAt: start - 24 * hour };
    assert.equal(
      itemsOf(print([old], yesterday).edition).some((item) => item.article.id === "f2"),
      false,
    );
  });

  it("knows a later copy of a story it shortened, from another publisher or address", () => {
    const long = `${"The ferry left at noon and never arrived. ".repeat(12)}`.trim();
    const cut = "The harbour master closed the port. The ferry company said on Thursday that it would…";
    for (const summary of [{ standfirst: long }, { standfirst: cut, excerptTruncated: true }]) {
      const first = told("f1", two, "Ferry Halcyon sinks outside Norwick harbour", summary);
      const yesterday = { ...print([first]).edition, cutoff: start - 12 * hour };
      const copy = told("f2", three, first.title, { ...summary, firstSeenAt: start - hour });
      assert.equal(
        itemsOf(print([copy], yesterday).edition).some((item) => item.article.id === "f2"),
        false,
      );
    }
  });

  it("prints after the reader took out a site that the last Edition printed", () => {
    const [first] = sinking as [Article, Article];
    const yesterday = { ...print([first]).edition, cutoff: start - 12 * hour };
    const without = editPaper(ticked, { kind: "removeSource", sourceId: two });
    assert.equal(print([newest], yesterday, without).edition.frontPage[0]?.article.id, "newest");
  });

  it("leads with the day's news, not with an older event that is new to the phone", () => {
    const old = [...sinking, told("f3", one, "Ferry Halcyon sinks: Norwick harbour shut")].map((entry) => ({
      ...entry,
      publishedAt: start - 60 * hour,
    }));
    const today = [
      told("g1", one, "Norwick museum fire destroys Roman mosaics", { standfirst: null }),
      told("g2", two, "Fire destroys Roman mosaics at Norwick museum", { standfirst: null }),
    ];
    assert.ok(["g1", "g2"].includes(print([...old, ...today]).edition.frontPage[0]?.article.id as string));
  });

  it("lets the reader's rules decide before stories are joined", () => {
    const [first, second] = sinking as [Article, Article];
    const old = { ...first, firstSeenAt: start - 30 * hour };
    const without = editPaper(ticked, { kind: "leaveOutWord", word: "passengers" });
    const ids = itemsOf(print([old, second], null, without).edition).map((item) => item.article.id);
    assert.ok(ids.includes("f1") && !ids.includes("f2"));
    const withoutThree = editPaper(ticked, { kind: "leaveOutSource", sourceId: three });
    const lead = print(sinking, null, withoutThree).edition.frontPage[0];
    assert.ok(lead?.reasons.every((reason) => reason.kind !== "event"));
    const allMuted = [one, two, three].reduce(
      (edited, sourceId) => editPaper(edited, { kind: "leaveOutSource", sourceId }),
      ticked,
    );
    assert.deepEqual(
      itemsOf(print([], null, allMuted).edition).map((item) => item.article.id),
      itemsOf(print([], null, own).edition).map((item) => item.article.id),
    );
  });

  it("keeps a story out for a word in the part of a summary that is cut off", () => {
    const long = `${"The ferry left at noon and never arrived. ".repeat(12)}Transfer rumours swirl.`;
    const entry = told("f1", one, "Ferry Halcyon sinks", { standfirst: long });
    assert.equal(
      itemsOf(print([entry]).edition).some((item) => item.article.id === "f1"),
      false,
    );
  });

  describe("an event that goes on", () => {
    const [first, second] = sinking as [Article, Article];
    const yesterday = { ...print([first]).edition, cutoff: start - 12 * hour };
    const seenBefore = { ...second, firstSeenAt: start - 13 * hour, publishedAt: start - 13 * hour };
    const followUp = told("f3", one, "Ferry Halcyon sinks outside Norwick harbour, captain held", {
      publishedAt: start - 7 * hour,
    });
    const small = [
      told("g1", one, "Norwick museum opens a garden of roses", { standfirst: null, publishedAt: start - hour }),
      told("g2", two, "Roses for the new garden of Norwick museum", { standfirst: null, publishedAt: start - hour }),
    ];

    it("leads with what is new, and counts every publisher that had it in the last day", () => {
      const [lead] = print([first, seenBefore, followUp, ...small], yesterday).edition.frontPage;
      assert.equal(lead?.article.id, "f3");
      assert.deepEqual(new Set(lead?.reasons.find((reason) => reason.kind === "event")?.alsoIn), new Set([two, three]));
    });

    it("doesn't count a publisher that had it longer ago, or that the reader left out", () => {
      const longAgo = { ...seenBefore, firstSeenAt: start - 30 * hour, publishedAt: start - 30 * hour };
      const [lead] = print([first, longAgo, followUp, ...small], yesterday).edition.frontPage;
      assert.ok(["g1", "g2"].includes(lead?.article.id as string));
      const [alone] = print([first, longAgo, followUp], yesterday).edition.frontPage;
      assert.deepEqual(alone?.reasons.find((reason) => reason.kind === "event")?.alsoIn, [two]);
      const without = editPaper(ticked, { kind: "leaveOutSource", sourceId: three });
      const [other] = print([first, seenBefore, followUp, ...small], yesterday, without).edition.frontPage;
      assert.ok(["g1", "g2"].includes(other?.article.id as string));
    });

    it("prints the newest report also in a paper printed after its hour, when all of them came later", () => {
      const late = (id: string, source: string, minutes: number): Article =>
        told(id, source, sinking[source === two ? 0 : 1]?.title as string, {
          firstSeenAt: start,
          publishedAt: start + (minutes * hour) / 60,
        });
      for (const [a, b] of [
        [10, 50],
        [50, 10],
      ] as const) {
        const [lead] = print([late("h1", two, a), late("h2", three, b)]).edition.frontPage;
        assert.equal(lead?.article.id, a > b ? "h1" : "h2");
      }
    });

    it("prints the newest report when it leads, whatever a trusted site has", () => {
      const trusting = editPaper(ticked, { kind: "setTrust", sourceId: two, trust: "trusted" });
      const later = { ...second, publishedAt: start - 2 * hour };
      assert.equal(print([first, later], null, trusting).edition.frontPage[0]?.article.id, "f2");
    });
  });

  it("gives an event only one publisher has no head start", () => {
    const { edition } = print([newest]);
    assert.ok(itemsOf(edition).every((item) => item.reasons.every((reason) => reason.kind !== "event")));
  });

  it("doesn't lead with an event the last Edition could print", () => {
    const yesterday = print([]).edition;
    const old = sinking.map((entry) => ({ ...entry, firstSeenAt: start - 24 * hour }));
    const today = print([newest, ...old], { ...yesterday, cutoff: start - 12 * hour }).edition;
    assert.equal(
      today.frontPage[0]?.reasons.some((reason) => reason.kind === "event"),
      false,
    );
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

  it("knows the publishers whose stories open on their own site, also in a pool from before it named them", () => {
    const { noWholeStories: _sites, ...before } = json;
    const result = parseStoryPool(before);
    assert.deepEqual(result.ok && result.pool.noWholeStories, noWholeStories);
  });

  it("knows the withdrawn facts, also in a pool from before it named them (spec 023)", () => {
    const { withdrawnFacts: _facts, ...before } = json;
    const result = parseStoryPool(before);
    assert.deepEqual(result.ok && result.pool.withdrawnFacts, withdrawnFacts);
  });

  it("reads a pool from before it had suggested sites, and one that couldn't name their lists", () => {
    const { sitesWithoutPictures: _sites, siteLists: _lists, ...before } = json;
    const expected = { ok: true, pool: { ...pool, siteLists: null } };
    assert.deepEqual(parseStoryPool(before), expected);
    assert.deepEqual(parseStoryPool({ ...json, siteLists: null }), expected);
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
