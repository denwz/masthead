import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { assembleEdition } from "./Assemble.ts";
import { constants } from "./Constants.ts";
import type { Article, Edition, EditionItem, Paper, PaperSource, Story } from "./Domain.ts";
import { ownPaperId } from "./OwnPaper.ts";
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

function newKeys(edition: Edition): string[] {
  return keys(allItems(edition).filter((item) => !item.reasons.some((reason) => reason.kind === "filled")));
}

function sectionOf(item: EditionItem): string | undefined {
  const reason = item.reasons.find((candidate) => candidate.kind === "section");
  return reason?.sectionId;
}

/** A Paper with a Section, and a source of its own, for every Story. */
function paperOfSections(storyCount: number): { paper: Paper; stories: Story[] } {
  const ids = Array.from({ length: storyCount }, (_, index) => `s${index}`);
  return {
    paper: paper({
      sections: ids.map((id) => ({ id, name: id, budget: 1 })),
      sources: ids.map((id) => ({ sourceId: id, trust: "normal", sectionId: id })),
    }),
    stories: ids.map((id) => story(id, [fresh(id, id)])),
  };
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
      story("d", [fresh("d", "trusted-world", { publishedAt: cutoff - 2 * hour })]),
    ];
    const edition = assembleEdition(paper(), stories, null, cutoff);
    assert.equal(edition.storyCount, 4);
    assert.deepEqual(keys(edition.frontPage), ["a", "d", "b"]);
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
    it("counts as new the Stories with an article first seen after the previous Edition's cutoff", () => {
      const previous = assembleEdition(paper(), [], null, cutoff - 6 * hour);
      const before = fresh("before", "trusted-world", { firstSeenAt: cutoff - 7 * hour });
      const after = fresh("after", "trusted-world", { firstSeenAt: cutoff - 5 * hour });
      const edition = assembleEdition(paper(), [story("a", [before]), story("b", [after])], previous, cutoff);
      assert.equal(edition.windowStart, cutoff - 6 * hour);
      assert.deepEqual(newKeys(edition), ["b"]);
    });

    it("counts the last 24 hours as new for a first Edition, and takes nothing after the cutoff", () => {
      const tooOld = fresh("old", "trusted-world", { firstSeenAt: cutoff - 25 * hour });
      const recent = fresh("recent", "trusted-world", { firstSeenAt: cutoff - 23 * hour });
      const tooNew = fresh("new", "trusted-world", { firstSeenAt: cutoff + hour });
      const stories = [story("a", [tooOld]), story("b", [recent]), story("c", [tooNew])];
      const edition = assembleEdition(paper(), stories, null, cutoff);
      assert.deepEqual(newKeys(edition), ["b"]);
      assert.deepEqual(keys(allItems(edition)), ["b", "a"]);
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
    it("goes to the Section the reader chose a word for, before the Section its source feeds", () => {
      const rules: Paper["rules"] = [{ kind: "section_keyword", sectionId: "tech", keyword: "tram" }];
      const both = story("s", [fresh("1", "trusted-world", { title: "New tram line opens" })]);
      const edition = assembleEdition(paper({ rules }), [both], null, cutoff);
      assert.deepEqual(keys(allItems(edition)), ["s"]);
      assert.deepEqual(edition.frontPage[0]?.reasons[0], {
        kind: "section",
        sectionId: "tech",
        via: "keyword",
        keyword: "tram",
      });
    });

    it("names the source, and keeps the full score, when the word's Section takes stories from it anyway", () => {
      const rules: Paper["rules"] = [{ kind: "section_keyword", sectionId: "world", keyword: "tram" }];
      const both = story("s", [fresh("1", "trusted-world", { title: "New tram line opens" })]);
      const [withWord] = allItems(assembleEdition(paper({ rules }), [both], null, cutoff));
      const [without] = allItems(assembleEdition(paper(), [both], null, cutoff));
      assert.deepEqual(withWord, without);
    });

    it("breaks a tie between two Sections' words on the earlier Section, and names the word", () => {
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

    describe("with a general and a subject feed of one publisher", () => {
      const sources: PaperSource[] = [
        { sourceId: "conversation-uk", trust: "normal", sectionId: "world" },
        { sourceId: "conversation-tech", trust: "normal", sectionId: "tech" },
        { sourceId: "conversation-arts", trust: "normal", sectionId: "quiet" },
      ];
      const address = { canonicalUrl: "https://conversation.example/chips" };
      const general = fresh("1", "conversation-uk", { ...address, publishedAt: cutoff - 5 * hour });
      const subject = fresh("2", "conversation-tech", address);

      it("prints the story once, in the subject feed's Section, as that feed's copy", () => {
        const edition = assembleEdition(paper({ sources }), [story("s", [general, subject])], null, cutoff);
        const items = allItems(edition);
        assert.deepEqual(
          items.map((item) => [item.storyKey, item.article.id]),
          [["s", "2"]],
        );
        assert.deepEqual(items[0]?.reasons[0], {
          kind: "section",
          sectionId: "tech",
          via: "source",
          sourceId: "conversation-tech",
        });
      });

      it("takes the earlier Section of two subject feeds, and the general feed's Section when it is alone", () => {
        const arts = fresh("3", "conversation-arts", address);
        const sectionFor = (articles: Article[]): string | undefined =>
          sectionOf(
            assembleEdition(paper({ sources }), [story("s", articles)], null, cutoff).frontPage[0] as EditionItem,
          );
        assert.equal(sectionFor([general, arts, subject]), "tech");
        assert.equal(sectionFor([general]), "world");
      });

      it("still shows the copy the reader trusts more", () => {
        const trusting = sources.map((source) =>
          source.sourceId === "conversation-uk" ? { ...source, trust: "trusted" as const } : source,
        );
        const [item] = allItems(
          assembleEdition(paper({ sources: trusting }), [story("s", [general, subject])], null, cutoff),
        );
        assert.equal(item?.article.id, "1");
        assert.equal(sectionOf(item as EditionItem), "tech");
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

  describe("a feed the reader added (spec 017)", () => {
    const nos = { url: "https://feeds.nos.example/nieuws", name: "NOS", language: "nl" };
    const sources: PaperSource[] = [
      { sourceId: "nos", trust: "normal", sectionId: "world", feed: nos },
      { sourceId: "ours", trust: "normal", sectionId: "world" },
    ];
    const from = (sourceId: string, count: number, overrides: Partial<Article> = {}): Story[] =>
      Array.from({ length: count }, (_, index) => {
        const id = `${sourceId}-${index + 1}`;
        const publishedAt = cutoff - (index + 1) * hour;
        return story(id, [fresh(id, sourceId, { title: `Report ${id}`, publishedAt, ...overrides })]);
      });
    const printedKeys = (stories: Story[], budget = 6): string[] => {
      const sections = [{ id: "world", name: "World", budget }];
      return keys(allItems(assembleEdition(paper({ sections, sources }), stories, null, cutoff)));
    };

    it("goes past 2 stories in a Section only where the place would stay empty, and never past the budget", () => {
      assert.deepEqual(printedKeys(from("nos", 8)), ["nos-1", "nos-2", "nos-3", "nos-4", "nos-5", "nos-6"]);
      assert.deepEqual(printedKeys([...from("nos", 8), ...from("ours", 8)], 3).sort(), ["nos-1", "nos-2", "ours-1"]);
    });

    it("leaves our own sources at 2, and every place they fill before the reader's third", () => {
      assert.deepEqual(printedKeys([...from("nos", 3), ...from("ours", 8)]).sort(), [
        "nos-1",
        "nos-2",
        "nos-3",
        "ours-1",
        "ours-2",
      ]);
      const older = from("ours", 2, { firstSeenAt: cutoff - 30 * hour, publishedAt: cutoff - 30 * hour });
      assert.deepEqual(printedKeys([...from("nos", 8), ...older], 4).sort(), ["nos-1", "nos-2", "ours-1", "ours-2"]);
    });

    it("keeps the Section in order: its third new story still comes before an older one", () => {
      const older = from("ours", 2, { firstSeenAt: cutoff - 30 * hour, publishedAt: cutoff - 30 * hour });
      assert.deepEqual(printedKeys([...from("nos", 4), ...older]), [
        // The Front Page takes one story of each source, then a second new one for a place left over.
        ...["nos-1", "nos-2", "ours-1"],
        ...["nos-3", "nos-4", "ours-2"],
      ]);
    });

    describe("from a publisher that stays at 2", () => {
      const capped = (sourceId: string, count: number, overrides: Partial<Article> = {}): Story[] =>
        from(sourceId, count).map((entry) => ({
          ...entry,
          articles: entry.articles.map((article) => ({
            ...article,
            canonicalUrl: `https://theconversation.com/${article.id}`,
            ...overrides,
          })),
        }));
      const two: PaperSource[] = [
        ...sources,
        { sourceId: "nos-sport", trust: "normal", sectionId: "world", feed: { ...nos, url: `${nos.url}/sport` } },
        { sourceId: "ours-too", trust: "normal", sectionId: "world" },
      ];
      const printedFrom = (stories: Story[]): string[] =>
        keys(
          allItems(
            assembleEdition(
              paper({ sections: [{ id: "world", name: "World", budget: 8 }], sources: two }),
              stories,
              null,
              cutoff,
            ),
          ),
        ).sort();

      it("leaves the other places empty", () => {
        assert.deepEqual(printedFrom(capped("nos", 8)), ["nos-1", "nos-2"]);
      });

      it("counts every feed the reader added from it as one source", () => {
        assert.deepEqual(printedFrom([...capped("nos", 1), ...capped("nos-sport", 8)]), ["nos-1", "nos-sport-1"]);
      });

      it("counts an added feed together with ours from it, whichever comes first", () => {
        const later = { publishedAt: cutoff - 12 * hour };
        assert.deepEqual(printedFrom([...capped("ours", 2), ...capped("nos", 8, later)]), ["ours-1", "ours-2"]);
        assert.deepEqual(printedFrom([...capped("nos", 2), ...capped("ours", 8, later)]), ["nos-1", "nos-2"]);
      });

      it("says a source is at its cap only when that source has the places", () => {
        const both = (sourceId: string): Story => {
          const [shared] = capped(sourceId, 1, { title: "One report", publishedAt: cutoff - 20 * hour });
          const other = fresh("wire", "wire", { title: "The same event", publishedAt: cutoff - 19 * hour });
          return story("shared", [...(shared as Story).articles, other]);
        };
        const shown = (stories: Story[]) =>
          allItems(
            assembleEdition(
              paper({
                sections: [{ id: "world", name: "World", budget: 8 }],
                sources: [...two, { sourceId: "wire", trust: "occasional", sectionId: "world" }],
              }),
              stories,
              null,
              cutoff,
            ),
          ).find((item) => item.storyKey === "shared");
        const capOf = (item: EditionItem | undefined) => item?.reasons.filter((reason) => reason.kind === "source_cap");

        const passedOver = shown([...capped("nos", 2), both("ours")]);
        assert.equal(passedOver?.article.sourceId, "wire");
        assert.deepEqual(capOf(passedOver), []);

        const full = shown([...capped("ours", 3).slice(1), both("ours")]);
        assert.equal(full?.article.sourceId, "wire");
        assert.deepEqual(capOf(full), [{ kind: "source_cap", sourceId: "ours" }]);
      });

      it("changes nothing between our own feeds, or for another site beside it", () => {
        assert.deepEqual(printedFrom([...capped("ours", 3), ...capped("ours-too", 3)]), [
          "ours-1",
          "ours-2",
          "ours-too-1",
          "ours-too-2",
        ]);
        assert.deepEqual(printedFrom([...capped("ours", 3), ...from("nos", 4)]), [
          "nos-1",
          "nos-2",
          "nos-3",
          "nos-4",
          "ours-1",
          "ours-2",
        ]);
      });
    });
  });

  describe("filling the places new stories leave (spec 015)", () => {
    const day = 24 * hour;
    const yesterday = cutoff - day;
    const seen = (id: string, sourceId: string, ago: number, overrides: Partial<Article> = {}): Article =>
      fresh(id, sourceId, { publishedAt: cutoff - ago, firstSeenAt: cutoff - ago, ...overrides });
    const older = (id: string, sourceId: string, ago = 30 * hour): Story => story(id, [seen(id, sourceId, ago)]);
    const printed = (stories: Story[], at: number): Edition => assembleEdition(paper(), stories, null, at);
    const nothingYesterday = printed([], yesterday);

    it("adds stories first seen in the last 72 hours, and says so", () => {
      const stories = [
        story("new", [fresh("new", "normal-world")]),
        older("two-days", "trusted-world", 48 * hour),
        older("too-old", "trusted-world", 73 * hour),
      ];
      const items = allItems(assembleEdition(paper(), stories, nothingYesterday, cutoff));
      assert.deepEqual(keys(items), ["new", "two-days"]);
      assert.deepEqual(
        items.map((item) => item.reasons.some((reason) => reason.kind === "filled")),
        [false, true],
      );
    });

    it("prints no older story while new ones fill the places, however it scores", () => {
      const one = paper({ sections: [{ id: "world", name: "World", budget: 1 }] });
      const stories = [older("older", "trusted-world", 25 * hour), story("new", [fresh("new", "normal-world")])];
      assert.deepEqual(keys(allItems(assembleEdition(one, stories, nothingYesterday, cutoff))), ["new"]);
    });

    it("never leads with an older story while there is a new one", () => {
      const stories = [
        older("older", "trusted-world", 25 * hour),
        story("new", [seen("new", "occasional-tech", 23 * hour)]),
      ];
      const edition = assembleEdition(paper(), stories, nothingYesterday, cutoff);
      assert.ok((edition.frontPage[1]?.score ?? 0) > (edition.frontPage[0]?.score ?? 0));
      assert.deepEqual(keys(edition.frontPage), ["new", "older"]);
    });

    it("counts new and older stories together towards 2 from one source in a Section", () => {
      const stories = [
        story("new", [fresh("new", "normal-world")]),
        older("older-1", "normal-world", 26 * hour),
        older("older-2", "normal-world", 27 * hour),
      ];
      assert.deepEqual(keys(allItems(assembleEdition(paper(), stories, nothingYesterday, cutoff))).sort(), [
        "new",
        "older-1",
      ]);
    });

    it("leaves out what any of the Paper's last three Editions printed", () => {
      const stories = [older("a", "trusted-world", 71 * hour), older("b", "normal-world", 47 * hour)];
      const first = printed([stories[0] as Story], cutoff - 3 * day + 2 * hour);
      const second = printed([stories[1] as Story], cutoff - 2 * day + 2 * hour);
      assert.equal(first.storyCount + second.storyCount, 2);
      assert.equal(assembleEdition(paper(), stories, nothingYesterday, cutoff, [second, first]).storyCount, 0);
      assert.deepEqual(keys(allItems(assembleEdition(paper(), stories, nothingYesterday, cutoff, [second]))), ["a"]);
    });

    it("recognises a printed story from a sister feed, at the same address or at another", () => {
      const text = { title: "Harbour reopens after storm repairs", standfirst: usableStandfirst };
      const before = printed([story("a", [seen("1", "trusted-world", 26 * hour, text)])], yesterday);
      assert.equal(before.storyCount, 1);
      const sameAddress = seen("2", "normal-world", 26 * hour, { canonicalUrl: "https://trusted-world.example/1" });
      const otherAddress = seen("3", "normal-world", 26 * hour, text);
      for (const copy of [sameAddress, otherAddress]) {
        assert.equal(assembleEdition(paper(), [story("b", [copy])], before, cutoff).storyCount, 0);
      }
    });

    it("knows a printed story when the copy it printed is gone and only another report is left", () => {
      const shown = seen("1", "trusted-world", 26 * hour, { title: "Harbour reopens after storm repairs" });
      const report = seen("2", "normal-world", 26 * hour, { title: "Second day of the harbour inquiry" });
      const before = printed([story("a", [shown, report])], yesterday);
      assert.deepEqual(keys(allItems(before)), ["a"]);
      assert.equal(assembleEdition(paper(), [story("a", [report])], before, cutoff).storyCount, 0);
    });

    it("doesn't call a printed story new because another feed lists it a day later, but does when there is a new report", () => {
      const before = printed([story("a", [seen("1", "trusted-world", 26 * hour)])], yesterday);
      const first = seen("1", "trusted-world", 26 * hour);
      const lateCopy = fresh("2", "normal-world", { canonicalUrl: first.canonicalUrl });
      const report = fresh("3", "normal-world", { title: "Second day of the harbour inquiry" });
      assert.equal(assembleEdition(paper(), [story("a", [first, lateCopy])], before, cutoff).storyCount, 0);
      const [item] = allItems(assembleEdition(paper(), [story("a", [first, report])], before, cutoff));
      assert.equal(
        item?.reasons.some((reason) => reason.kind === "filled"),
        false,
      );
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

    it("has a lead and 4 more on the Front Page, at most 3 per Section and 2 per feed", () => {
      assert.equal(edition.frontPage.length, 5);
      const sections = edition.frontPage.map(sectionOf);
      const sources = edition.frontPage.map((item) => item.article.sourceId);
      for (const section of new Set(sections)) {
        assert.ok(sections.filter((candidate) => candidate === section).length <= constants.frontPage.most.perSection);
      }
      for (const source of new Set(sources)) {
        assert.ok(sources.filter((candidate) => candidate === source).length <= constants.frontPage.most.perPublisher);
      }
      assert.deepEqual(
        edition.frontPage.map((item) => item.reasons.at(-1)),
        [1, 2, 3, 4, 5].map((rank) => ({ kind: "front_page", rank })),
      );
    });

    for (const [storyCount, onFrontPage] of [
      [4, 4],
      [20, 5],
      [30, 8],
      [44, 11],
      [60, 11],
    ] as const) {
      it(`puts ${onFrontPage} of ${storyCount} Stories on the Front Page: a quarter, from 5 to 11`, () => {
        const wide = paperOfSections(storyCount);
        const printed = assembleEdition(wide.paper, wide.stories, null, cutoff);
        assert.equal(printed.storyCount, storyCount);
        assert.equal(printed.frontPage.length, onFrontPage);
      });
    }

    describe("the Front Page's variety", () => {
      const inWorld = ["a", "b", "c", "d"].map((sourceId) => ({
        sourceId,
        trust: "normal" as const,
        sectionId: "world",
      }));
      const inTech = ["e", "f", "g"].map((sourceId) => ({ sourceId, trust: "occasional" as const, sectionId: "tech" }));
      const inQuiet = { sourceId: "h", trust: "occasional" as const, sectionId: "quiet" };
      const aged = (sourceId: string, age: number): Story =>
        story(`${sourceId}${age}`, [
          fresh(`${sourceId}${age}`, sourceId, { publishedAt: cutoff - age * hour, firstSeenAt: cutoff - age * hour }),
        ]);
      const frontOf = (...stories: Story[]): string[] =>
        keys(assembleEdition(paper({ sources: [...inWorld, ...inTech, inQuiet] }), stories, null, cutoff).frontPage);

      it("takes a third Story from a Section only when the other Sections leave a place", () => {
        const stories = [aged("a", 1), aged("b", 2), aged("c", 3), aged("e", 4), aged("f", 5)];
        assert.deepEqual(frontOf(...stories, aged("h", 6)), ["a1", "b2", "e4", "f5", "h6"]);
        assert.deepEqual(frontOf(...stories), ["a1", "b2", "c3", "e4", "f5"]);
      });

      it("takes a second Story from a source only when no other source has one that fits", () => {
        const stories = [aged("a", 1), aged("a", 2), aged("b", 3), aged("e", 4), aged("f", 5)];
        assert.deepEqual(frontOf(...stories, aged("g", 6)), ["a1", "b3", "e4", "f5", "g6"]);
        assert.deepEqual(frontOf(...stories), ["a1", "a2", "b3", "e4", "f5"]);
      });

      it("never takes more than 3 Stories from one Section or 2 from one source", () => {
        assert.deepEqual(frontOf(aged("a", 1), aged("b", 2), aged("c", 3), aged("d", 4)), ["a1", "b2", "c3"]);
        assert.deepEqual(frontOf(aged("e", 1), aged("e", 2), aged("a", 3)), ["a3", "e1", "e2"]);
      });

      it("counts all feeds of one publisher as one source, without losing a Story", () => {
        const feeds = ["conversation-uk", "conversation-us", "the-conversation", "conversation-ai"];
        const sources = ["world", "tech", "quiet", "tech"].map((sectionId, index) => ({
          sourceId: feeds[index] as string,
          trust: "trusted" as const,
          sectionId,
        }));
        const stories = [...feeds.map((id, index) => aged(id, index + 1)), aged("a", 5), aged("e", 6), aged("h", 7)];
        const printed = assembleEdition(
          paper({ sources: [...sources, ...inWorld, ...inTech, inQuiet] }),
          stories,
          null,
          cutoff,
        );
        assert.deepEqual(keys(printed.frontPage).sort(), ["a5", "conversation-uk1", "conversation-us2", "e6", "h7"]);
        assert.equal(printed.storyCount, stories.length);
      });

      describe("in a Paper with three feeds of one publisher", () => {
        const feeds = ["paris", "paris-sport", "paris-arts"].map((sourceId, index) => ({
          sourceId,
          trust: "normal" as const,
          sectionId: ["world", "tech", "quiet"][index] as string,
        }));
        const from = (sourceId: string, ...ages: number[]): Story[] =>
          ages.map((age) => {
            const at = cutoff - age * hour;
            const canonicalUrl = `https://paris.example/${sourceId}/${age}`;
            return story(`${sourceId}-${age}`, [
              fresh(`${sourceId}-${age}`, sourceId, { canonicalUrl, publishedAt: at, firstSeenAt: at }),
            ]);
          });
        const print = (id: string, sources: PaperSource[], stories: Story[]): Edition =>
          assembleEdition(paper({ id, sources }), stories, null, cutoff);
        const all = [...from("paris", 1, 2), ...from("paris-sport", 3, 4), ...from("paris-arts", 5, 6)];

        it("fills the places that would stay empty when the Paper is the reader's own", () => {
          assert.equal(print("morning-brief", feeds, all).frontPage.length, 2);
          const own = print(ownPaperId, feeds, all);
          assert.deepEqual(keys(own.frontPage), [
            "paris-1",
            "paris-2",
            "paris-sport-3",
            "paris-sport-4",
            "paris-arts-5",
          ]);
          assert.equal(own.storyCount, all.length);
        });

        it("still lets every other publisher go first, also with older Stories", () => {
          const others = [aged("a", 7), aged("e", 8), aged("h", 30)];
          const front = keys(
            print(ownPaperId, [...feeds, ...inWorld, ...inTech, inQuiet], [...all.slice(0, 5), ...others]).frontPage,
          );
          assert.deepEqual(front, ["paris-1", "paris-2", "a7", "e8", "h30"]);
        });

        it("keeps to 3 Stories from one Section and 2 from one source", () => {
          const added = { url: "https://paris.example/feed", name: "Paris", language: "fr" };
          const oneFeed: PaperSource[] = [{ sourceId: "paris", trust: "normal", sectionId: "world", feed: added }];
          assert.deepEqual(keys(print(ownPaperId, oneFeed, from("paris", 1, 2, 3)).frontPage), ["paris-1", "paris-2"]);
          const oneSection = feeds.map((source) => ({ ...source, sectionId: "world" }));
          assert.equal(print(ownPaperId, oneSection, all).frontPage.length, 3);
        });
      });

      it("takes a second new Story from one source before an older one from another", () => {
        const stories = [aged("a", 1), aged("a", 2), aged("b", 3), aged("e", 4), aged("e", 5), aged("f", 30)];
        assert.deepEqual(frontOf(...stories), ["a1", "a2", "b3", "e4", "e5"]);
      });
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
            case "filled":
              assert.fail("a full first Edition holds only new stories");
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
