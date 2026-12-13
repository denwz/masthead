import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { assembleEdition } from "./Assemble.ts";
import { constants } from "./Constants.ts";
import type { Article, Edition, EditionItem, Paper, PaperSource, Story } from "./Domain.ts";
import { containsPhrase } from "./Text.ts";
import { article, hour, paper, shuffled, start, story } from "./testing/Builders.ts";

const cutoff = start + 12 * hour;
const usableStandfirst = "A standfirst long enough to print under the headline, at more than eighty characters.";
const otherStandfirsts = [
  "Councillors voted to extend the tram line by six kilometres to the airport, with work to start next year.",
  "Researchers say the tiny orange frog, found on a single mountain in the rainforest, is new to science.",
];

function fresh(id: string, sourceId: string, overrides: Partial<Article> = {}): Article {
  return article({ id, sourceId, publishedAt: cutoff - hour, firstSeenAt: cutoff - hour, ...overrides });
}

function allItems(edition: Edition): EditionItem[] {
  return [...edition.frontPage, ...edition.sections.flatMap((section) => section.items)];
}

function keys(items: EditionItem[]): string[] {
  return items.map((item) => item.storyKey);
}

function sectionOf(item: EditionItem): string | undefined {
  const reason = item.reasons.find((candidate) => candidate.kind === "section");
  return reason?.sectionId;
}

/** A Paper with many sources across its Sections, and three Stories from each source at different ages. */
function busyPaper(): { paper: Paper; stories: Story[] } {
  const sources: PaperSource[] = [
    ...["w1", "w2", "w3", "w4"].map((sourceId) => ({ sourceId, trust: "normal" as const, sectionId: "world" })),
    ...["t1", "t2", "t3"].map((sourceId) => ({ sourceId, trust: "trusted" as const, sectionId: "tech" })),
    ...["q1", "q2"].map((sourceId) => ({ sourceId, trust: "occasional" as const, sectionId: "quiet" })),
  ];
  const stories = sources.flatMap((source, sourceIndex) =>
    [1, 2, 3].map((age) => {
      const id = `${source.sourceId}-${age}`;
      const shared = fresh(`${id}-b`, sources[(sourceIndex + 1) % sources.length]?.sourceId as string, {
        title: `Second report ${id}`,
        publishedAt: cutoff - age * hour,
        firstSeenAt: cutoff - age * hour,
      });
      const own = fresh(`${id}-a`, source.sourceId, {
        title: `First report ${id}`,
        publishedAt: cutoff - age * 2 * hour,
        firstSeenAt: cutoff - age * 2 * hour,
      });
      return story(id, age === 1 ? [own, shared] : [own]);
    }),
  );
  return { paper: paper({ sources }), stories };
}

describe("assembleEdition", () => {
  describe("a quiet day", () => {
    const edition = assembleEdition(paper(), [], null, cutoff);

    it("still builds the Edition, with every Section present and empty", () => {
      assert.equal(edition.storyCount, 0);
      assert.deepEqual(edition.frontPage, []);
      assert.deepEqual(edition.sections, [
        { sectionId: "world", items: [] },
        { sectionId: "tech", items: [] },
        { sectionId: "quiet", items: [] },
      ]);
    });

    it("records its window and the next delivery", () => {
      assert.equal(edition.paperId, "paper-1");
      assert.equal(edition.cutoff, cutoff);
      assert.equal(edition.windowStart, cutoff - constants.firstEditionLookbackMs);
      assert.equal(edition.nextDelivery, Date.UTC(2027, 2, 29, 5, 30));
    });
  });

  it("keeps an empty Section when others have stories", () => {
    const stories = [
      story("a", [fresh("a", "trusted-world")]),
      story("b", [fresh("b", "normal-world")]),
      story("c", [fresh("c", "normal-world", { publishedAt: cutoff - 2 * hour })]),
    ];
    const edition = assembleEdition(paper(), stories, null, cutoff);
    assert.equal(edition.storyCount, 3);
    assert.deepEqual(keys(edition.frontPage), ["a", "b"]);
    assert.deepEqual(
      edition.sections.map((section) => [section.sectionId, keys(section.items)]),
      [
        ["world", ["c"]],
        ["tech", []],
        ["quiet", []],
      ],
    );
  });

  describe("own sources only", () => {
    const covered = story("s", [
      fresh("1", "trusted-world"),
      fresh("2", "other-1"),
      fresh("3", "normal-world"),
      fresh("4", "other-2"),
      fresh("5", "other-3"),
    ]);
    const elsewhere = story("t", [fresh("6", "other-1")]);
    const edition = assembleEdition(paper(), [covered, elsewhere], null, cutoff);

    it("counts coverage from the Paper's sources alone", () => {
      const [item] = allItems(edition);
      assert.deepEqual(
        item?.reasons.find((reason) => reason.kind === "coverage"),
        { kind: "coverage", sources: 2 },
      );
      assert.equal(item?.article.sourceId, "trusted-world");
    });

    it("never mentions another source, and drops Stories only other sources covered", () => {
      assert.deepEqual(keys(allItems(edition)), ["s"]);
      assert.doesNotMatch(JSON.stringify(edition), /other-/);
    });
  });

  describe("the window", () => {
    it("takes Stories with an article first seen after the previous Edition's cutoff", () => {
      const previous = assembleEdition(paper(), [], null, cutoff - 6 * hour);
      const before = fresh("before", "trusted-world", { firstSeenAt: cutoff - 7 * hour });
      const after = fresh("after", "trusted-world", { firstSeenAt: cutoff - 5 * hour });
      const edition = assembleEdition(paper(), [story("a", [before]), story("b", [after])], previous, cutoff);
      assert.equal(edition.windowStart, cutoff - 6 * hour);
      assert.deepEqual(keys(allItems(edition)), ["b"]);
    });

    it("takes the last 24 hours for a first Edition, and nothing after the cutoff", () => {
      const tooOld = fresh("old", "trusted-world", { firstSeenAt: cutoff - 25 * hour });
      const recent = fresh("recent", "trusted-world", { firstSeenAt: cutoff - 23 * hour });
      const tooNew = fresh("new", "trusted-world", { firstSeenAt: cutoff + hour });
      const stories = [story("a", [tooOld]), story("b", [recent]), story("c", [tooNew])];
      assert.deepEqual(keys(allItems(assembleEdition(paper(), stories, null, cutoff))), ["b"]);
    });
  });

  describe("rules", () => {
    const rules: Paper["rules"] = [
      { kind: "mute_source", sourceId: "normal-world" },
      { kind: "exclude_keyword", keyword: "gossip" },
    ];

    it("leaves out a muted source's articles", () => {
      const onlyMuted = story("a", [fresh("1", "normal-world")]);
      const mixed = story("b", [fresh("2", "trusted-world"), fresh("3", "normal-world")]);
      const edition = assembleEdition(paper({ rules }), [onlyMuted, mixed], null, cutoff);
      assert.deepEqual(keys(allItems(edition)), ["b"]);
      assert.deepEqual(
        allItems(edition)[0]?.reasons.find((reason) => reason.kind === "coverage"),
        { kind: "coverage", sources: 1 },
      );
    });

    it("leaves out articles matching an exclude keyword, and Stories with nothing else", () => {
      const onlyGossip = story("a", [fresh("1", "trusted-world", { title: "Celebrity gossip roundup" })]);
      const mixed = story("b", [
        fresh("2", "trusted-world", { title: "Gossip about the harbour vote" }),
        fresh("3", "unassigned", { title: "Harbour vote result", standfirst: usableStandfirst }),
      ]);
      const edition = assembleEdition(
        paper({ rules, sources: [...paper().sources.slice(0, 1), { ...paper().sources[3]!, sectionId: "world" }] }),
        [onlyGossip, mixed],
        null,
        cutoff,
      );
      assert.deepEqual(
        allItems(edition).map((item) => [item.storyKey, item.article.id]),
        [["b", "3"]],
      );
    });
  });

  it("dates an article no later than when it was first seen, so a future date earns no extra recency", () => {
    const future = fresh("future", "trusted-world", {
      publishedAt: cutoff + 48 * hour,
      firstSeenAt: cutoff - 2 * hour,
    });
    const honest = fresh("honest", "normal-world", { publishedAt: cutoff - hour, firstSeenAt: cutoff - hour });
    const edition = assembleEdition(paper(), [story("f", [future]), story("h", [honest])], null, cutoff);
    const futureItem = allItems(edition).find((item) => item.storyKey === "f");
    assert.deepEqual(
      futureItem?.reasons.find((reason) => reason.kind === "recency"),
      {
        kind: "recency",
        newestPublishedAt: cutoff - 2 * hour,
      },
    );
    assert.equal(futureItem?.score, 1.5 * 0.5 ** (2 / 12));
  });

  describe("Sections", () => {
    it("places a Story matching two Sections once, where it scores highest", () => {
      const rules: Paper["rules"] = [{ kind: "section_keyword", sectionId: "tech", keyword: "tram" }];
      const both = story("s", [fresh("1", "trusted-world", { title: "New tram line opens" })]);
      const edition = assembleEdition(paper({ rules }), [both], null, cutoff);
      assert.deepEqual(keys(allItems(edition)), ["s"]);
      assert.deepEqual(edition.frontPage[0]?.reasons[0], {
        kind: "section",
        sectionId: "world",
        via: "source",
        sourceId: "trusted-world",
      });
    });

    it("prefers a later Section matched by source over an earlier one matched by keyword", () => {
      const rules: Paper["rules"] = [{ kind: "section_keyword", sectionId: "world", keyword: "tram" }];
      const both = story("s", [fresh("1", "occasional-tech", { title: "New tram line opens" })]);
      const edition = assembleEdition(paper({ rules }), [both], null, cutoff);
      assert.equal(sectionOf(edition.frontPage[0] as EditionItem), "tech");
    });

    it("breaks a tie between Sections on the earlier one, and names the keyword", () => {
      const rules: Paper["rules"] = [
        { kind: "section_keyword", sectionId: "quiet", keyword: "tram" },
        { kind: "section_keyword", sectionId: "tech", keyword: "tram line" },
      ];
      const both = story("s", [fresh("1", "unassigned", { title: "New tram line opens" })]);
      const edition = assembleEdition(paper({ rules }), [both], null, cutoff);
      assert.deepEqual(edition.frontPage[0]?.reasons[0], {
        kind: "section",
        sectionId: "tech",
        via: "keyword",
        keyword: "tram line",
      });
    });

    it("leaves out a Story that matches no Section", () => {
      const nowhere = story("s", [fresh("1", "unassigned", { title: "New tram line opens" })]);
      assert.equal(assembleEdition(paper(), [nowhere], null, cutoff).storyCount, 0);
    });
  });

  describe("budgets and source diversity", () => {
    const sources: PaperSource[] = [
      { sourceId: "busy", trust: "trusted", sectionId: "world" },
      ...["s2", "s3", "s4", "s5", "s6"].map((sourceId) => ({ sourceId, trust: "normal" as const, sectionId: "world" })),
    ];
    const fromBusy = [1, 2, 3, 4, 5].map((n) => story(`busy-${n}`, [fresh(`busy-${n}`, "busy")]));
    const fromOthers = ["s2", "s3", "s4", "s5", "s6"].map((sourceId) => story(sourceId, [fresh(sourceId, sourceId)]));
    const edition = assembleEdition(paper({ sources }), [...fromBusy, ...fromOthers], null, cutoff);
    const world = allItems(edition).filter((item) => sectionOf(item) === "world");

    it("fills a Section to its budget, Front Page stories included", () => {
      assert.equal(world.length, 6);
      assert.equal(edition.storyCount, 6);
    });

    it("shows at most 2 Stories from one source in a Section", () => {
      assert.equal(world.filter((item) => item.article.sourceId === "busy").length, 2);
    });

    it("shows another source's article when the best source is at its cap, and skips the Story if none is left", () => {
      const sharedSources = [...sources, { sourceId: "late", trust: "occasional" as const, sectionId: "world" }];
      const older = { publishedAt: cutoff - 20 * hour };
      const shared = story("shared", [fresh("x", "busy", older), fresh("y", "late", older)]);
      const result = assembleEdition(
        paper({ sources: sharedSources }),
        [...fromBusy.slice(0, 3), shared],
        null,
        cutoff,
      );
      const shownFor = new Map(allItems(result).map((item) => [item.storyKey, item.article.sourceId]));
      assert.equal(shownFor.get("shared"), "late");
      assert.equal(shownFor.size, 3);
      const sharedItem = allItems(result).find((item) => item.storyKey === "shared");
      assert.deepEqual(
        sharedItem?.reasons.find((reason) => reason.kind === "trust"),
        {
          kind: "trust",
          sourceId: "busy",
          tier: "trusted",
        },
      );
      assert.deepEqual(
        sharedItem?.reasons.find((reason) => reason.kind === "source_cap"),
        {
          kind: "source_cap",
          sourceId: "busy",
        },
      );
      for (const item of allItems(result).filter((candidate) => candidate.storyKey !== "shared")) {
        assert.equal(
          item.reasons.find((reason) => reason.kind === "source_cap"),
          undefined,
        );
      }
    });
  });

  describe("the article shown", () => {
    const sources: PaperSource[] = ["n1", "n2", "n3", "n4"].map((sourceId) => ({
      sourceId,
      trust: "normal" as const,
      sectionId: "world",
    }));
    const shown = (articles: Article[]): string | undefined =>
      allItems(
        assembleEdition(paper({ sources: [...sources, ...paper().sources] }), [story("s", articles)], null, cutoff),
      )[0]?.article.id;

    it("comes from the highest-trust source first", () => {
      const complete = { standfirst: usableStandfirst, imageUrl: "https://img.example/1.jpg" };
      assert.equal(shown([fresh("normal", "n1", complete), fresh("trusted", "trusted-world")]), "trusted");
    });

    it("then has a usable standfirst, then an image, then is the earliest, then has the lower id", () => {
      const imageOnly = fresh("image", "n1", { imageUrl: "https://img.example/1.jpg" });
      const standfirstOnly = fresh("standfirst", "n2", { standfirst: usableStandfirst });
      const both = fresh("both", "n3", { standfirst: otherStandfirsts[0], imageUrl: "https://img.example/2.jpg" });
      const bothEarlier = fresh("both-earlier", "n4", {
        standfirst: otherStandfirsts[1],
        imageUrl: "https://img.example/3.jpg",
        publishedAt: cutoff - 2 * hour,
      });
      assert.equal(shown([imageOnly, standfirstOnly]), "standfirst");
      assert.equal(shown([standfirstOnly, both]), "both");
      assert.equal(shown([both, bothEarlier]), "both-earlier");
      assert.equal(shown([fresh("second", "n1"), fresh("first", "n2")]), "first");
    });

    it("names the shown article's source in the trust reason when trust is equal", () => {
      const imageOnly = fresh("image", "n1", { imageUrl: "https://img.example/1.jpg" });
      const standfirstOnly = fresh("standfirst", "n2", { standfirst: usableStandfirst });
      const [item] = allItems(
        assembleEdition(paper({ sources }), [story("s", [imageOnly, standfirstOnly])], null, cutoff),
      );
      assert.equal(item?.article.sourceId, "n2");
      assert.deepEqual(
        item?.reasons.find((reason) => reason.kind === "trust"),
        {
          kind: "trust",
          sourceId: "n2",
          tier: "normal",
        },
      );
    });

    it("is one copy of syndicated text, which counts as one source", () => {
      const wire = { title: "Harbour reopens after storm repairs", standfirst: usableStandfirst };
      const edition = assembleEdition(
        paper(),
        [story("s", [fresh("1", "normal-world", wire), fresh("2", "trusted-world", wire)])],
        null,
        cutoff,
      );
      const [item] = allItems(edition);
      assert.equal(item?.article.id, "2");
      assert.deepEqual(
        item?.reasons.find((reason) => reason.kind === "coverage"),
        { kind: "coverage", sources: 1 },
      );
    });
  });

  describe("a full Edition", () => {
    const { paper: busy, stories } = busyPaper();
    const edition = assembleEdition(busy, stories, null, cutoff);

    it("has a lead and 4 more on the Front Page, at most 2 per Section and 1 per source", () => {
      assert.equal(edition.frontPage.length, constants.frontPage.size);
      const sections = edition.frontPage.map(sectionOf);
      const sources = edition.frontPage.map((item) => item.article.sourceId);
      for (const section of new Set(sections)) {
        assert.ok(sections.filter((candidate) => candidate === section).length <= constants.frontPage.perSection);
      }
      assert.equal(new Set(sources).size, sources.length);
      assert.deepEqual(
        edition.frontPage.map((item) => item.reasons.at(-1)),
        [1, 2, 3, 4, 5].map((rank) => ({ kind: "front_page", rank })),
      );
    });

    it("leads with the highest score and never repeats a Front Page story in its Section", () => {
      const items = allItems(edition);
      assert.equal(edition.frontPage[0]?.score, Math.max(...items.map((item) => item.score)));
      assert.equal(new Set(keys(items)).size, items.length);
      assert.equal(edition.storyCount, items.length);
      assert.equal(edition.storyCount, 6 + 3 + 2);
    });

    it("orders each Section by score", () => {
      for (const section of edition.sections) {
        const scores = section.items.map((item) => item.score);
        assert.deepEqual(
          scores,
          [...scores].sort((a, b) => b - a),
        );
      }
    });

    it("gives every item reasons that can be checked against the Paper and its Story alone", () => {
      const storyByKey = new Map(stories.map((candidate) => [candidate.key, candidate]));
      for (const section of edition.sections) {
        for (const item of section.items) {
          assert.equal(sectionOf(item), section.sectionId);
        }
      }
      for (const item of allItems(edition)) {
        const articles = storyByKey.get(item.storyKey)?.articles ?? [];
        const own = articles.filter((candidate) =>
          busy.sources.some((source) => source.sourceId === candidate.sourceId),
        );
        assert.ok(own.some((candidate) => candidate.id === item.article.id));
        for (const reason of item.reasons) {
          switch (reason.kind) {
            case "section":
              assert.ok(busy.sections.some((section) => section.id === reason.sectionId));
              if (reason.via === "source") {
                const source = busy.sources.find((candidate) => candidate.sourceId === reason.sourceId);
                assert.equal(source?.sectionId, reason.sectionId);
                assert.ok(own.some((candidate) => candidate.sourceId === reason.sourceId));
              } else {
                assert.ok(own.some((candidate) => containsPhrase(candidate.title, reason.keyword)));
              }
              break;
            case "trust":
              assert.equal(busy.sources.find((source) => source.sourceId === reason.sourceId)?.trust, reason.tier);
              break;
            case "coverage":
              assert.equal(reason.sources, new Set(own.map((candidate) => candidate.sourceId)).size);
              break;
            case "recency":
              assert.equal(
                reason.newestPublishedAt,
                Math.max(...own.map((candidate) => Math.min(candidate.publishedAt, candidate.firstSeenAt))),
              );
              break;
            case "source_cap":
              assert.ok(own.some((candidate) => candidate.sourceId === reason.sourceId));
              assert.notEqual(item.article.sourceId, reason.sourceId);
              break;
            case "front_page":
              assert.ok(edition.frontPage.includes(item));
              break;
          }
        }
      }
    });

    it("is the same whatever order the stories and their articles arrive in", () => {
      for (const seed of [1, 2, 3]) {
        const reordered = shuffled(stories, seed).map((candidate, index) => ({
          ...candidate,
          articles: shuffled(candidate.articles, seed + index),
        }));
        assert.deepEqual(assembleEdition(busy, reordered, null, cutoff), edition);
      }
    });
  });
});
