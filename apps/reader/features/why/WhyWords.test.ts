import { describe, expect, it, jest } from "@jest/globals";
import {
  type EditionBundle,
  type EditionItem,
  findEditionItem,
  ownPaperId,
  parseEditionBundle,
  type Reason,
} from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";

import { published } from "../article/ArticleWords";
import { closingLine, explanation, ordinal, rulesLinkLabel, rulesWords, withChanges } from "./WhyWords";

const parsed = parseEditionBundle(fixture);
if (!parsed.ok) {
  throw new Error(parsed.reason);
}
const bundle: EditionBundle = parsed.bundle;

function story(key: string): EditionItem {
  const item = findEditionItem(bundle, key);
  if (item === null) {
    throw new Error(`No story ${key} in the fixture`);
  }
  return item;
}

function withReasons(key: string, reasons: Reason[]): EditionItem {
  return { ...story(key), reasons };
}

function text(lines: { label: string; text: string }[], label: string): string | undefined {
  return lines.find((line) => line.label === label)?.text;
}

const halving = "Newer stories count for more: a story’s weight halves every 12 hours.";

describe("explanation", () => {
  it("explains the lead in the order of the spec, in the paper's voice", () => {
    expect(explanation(bundle, story("lead"))).toEqual([
      {
        label: "Section",
        text: "In News, because The Morning Brief’s News section takes stories from The Harbour Courier.",
      },
      {
        label: "Place",
        text: "On the front page, 1st of 5. The front page takes new stories before older ones, each time the highest-scoring from as many publishers as it can: at most 3 from one section and 2 from one publisher.",
      },
      { label: "Reported by", text: "3 of the paper’s sources reported it." },
      { label: "Published", text: `Published yesterday, 20:37. ${halving}` },
      { label: "Trust", text: "Every source in The Morning Brief counts the same." },
    ]);
  });

  it("gives every story in the fixture a Section, place, coverage, recency and trust line", () => {
    const items = [...bundle.edition.frontPage, ...bundle.edition.sections.flatMap((section) => section.items)];
    for (const item of items) {
      expect(explanation(bundle, item).map((line) => line.label)).toEqual([
        "Section",
        "Place",
        "Reported by",
        "Published",
        "Trust",
      ]);
    }
  });

  it("names the word a Section looks for, and a story's place in its Section", () => {
    const lines = explanation(bundle, story("news-3"));
    expect(text(lines, "Section")).toBe("In News, because it mentions “water bills”, a word News looks for.");
    expect(text(lines, "Place")).toBe("3rd of 6 in News.");
  });

  it("names the one source that reported a story", () => {
    expect(text(explanation(bundle, story("news-2")), "Reported by")).toBe("Only Valley Post reported it.");
  });

  it("writes the time a story was published as the Article view does", () => {
    const today = withReasons("news-2", [{ kind: "recency", newestPublishedAt: Date.UTC(2026, 11, 14, 7, 12) }]);
    expect(text(explanation(bundle, today), "Published")).toBe(`Published 07:12. ${halving}`);
    const older = withReasons("news-2", [{ kind: "recency", newestPublishedAt: Date.UTC(2026, 11, 11, 9, 5) }]);
    const asArticle = published(Date.UTC(2026, 11, 11, 9, 5), { date: bundle.date, timezone: bundle.paper.timezone });
    expect(asArticle).toMatch(/^Published Friday,\s11\sDecember, 09:05$/);
    expect(text(explanation(bundle, older), "Published")).toBe(`${asArticle}. ${halving}`);
  });

  it("says which source the reader added, and when its story was published, also after the paper's hour", () => {
    const { rules } = bundle.paper;
    if (rules === null) {
      throw new Error("The fixture carries its rules");
    }
    const { sourceId } = story("news-2").article;
    const added: EditionBundle = {
      ...bundle,
      paper: {
        ...bundle.paper,
        rules: {
          ...rules,
          sources: rules.sources.map((source) =>
            source.sourceId === sourceId ? { ...source, feed: { language: "tr", missing: null } } : source,
          ),
        },
      },
    };
    const paperHour = Date.UTC(2026, 11, 14, 6, 30);
    const item = withReasons("news-2", [{ kind: "recency", newestPublishedAt: paperHour }]);
    const later = { ...item, article: { ...item.article, publishedAt: Date.UTC(2026, 11, 14, 8, 5) } };
    const name = bundle.sources[sourceId];
    expect(explanation(added, later)).toEqual([
      expect.objectContaining({
        label: "Added by you",
        text: `You added ${name} by its address. Slowpaper hasn’t checked it.`,
      }),
      expect.objectContaining({ label: "Place" }),
      { label: "Published", text: `Published 08:05. ${halving}` },
    ]);
    expect(rulesWords(added)?.shared).toContain(
      "A site you added yourself can also fill places that would stay empty. Some sources stay at 2.",
    );
    expect(rulesWords(bundle)?.shared.join(" ")).not.toContain("added yourself");
  });

  it("says that a site was ticked on a list, who has the event, and why it leads (spec 022, item 7)", () => {
    const { rules } = bundle.paper;
    const own: EditionBundle = {
      ...bundle,
      paper: {
        ...bundle.paper,
        id: ownPaperId,
        rules: rules && {
          ...rules,
          sources: rules.sources.map((source) =>
            source.sourceId === story("lead").article.sourceId
              ? { ...source, feed: { language: "en", missing: null, suggested: true } }
              : source,
          ),
        },
      },
    };
    const also = (alsoIn: string[], leads?: true): EditionItem =>
      withReasons("lead", [...story("lead").reasons, { kind: "event", alsoIn, ...(leads ? { leads } : {}) }]);
    const main = explanation(own, also(["valley-post", "meridian-weekly"], true));
    expect(text(main, "Added by you")).toBe("You ticked The Harbour Courier on one of our lists.");
    expect(text(main, "Place")).toBe(
      "It leads the front page, because, of the new stories from the last 24 hours, none has more publishers in your paper. Between equals, the higher score leads.",
    );
    expect(text(main, "Reported by")).toBe(
      `3 publishers in your paper have this: The Harbour Courier, Valley Post and ${bundle.sources["meridian-weekly"]}. This is the newest report.`,
    );
    const other = explanation(own, also(["valley-post"]));
    expect(text(other, "Reported by")).toBe(
      "2 publishers in your paper have this: The Harbour Courier and Valley Post.",
    );
    expect(text(other, "Place")).toMatch(/^On the front page, 1st of 5\./);
    expect(text(explanation(own, also(["nowhere"])), "Reported by")).toBeUndefined();
    const shared = rulesWords(own)?.shared.join(" ");
    expect(shared).toContain(
      "The front page leads with the new story of the last 24 hours that most publishers in the paper have",
    );
    expect(shared).not.toContain("added yourself");
  });

  it("says who counts a source for more or less when the Paper's sources differ", () => {
    const rules = bundle.paper.rules;
    if (rules === null) {
      throw new Error("The fixture carries its rules");
    }
    const mixed: EditionBundle = {
      ...bundle,
      paper: {
        ...bundle.paper,
        rules: {
          ...rules,
          sources: rules.sources.map((source) =>
            source.sourceId === "valley-post" ? { ...source, trust: "occasional" } : source,
          ),
        },
      },
    };
    const own: EditionBundle = { ...mixed, paper: { ...mixed.paper, id: ownPaperId } };
    const trust = (paper: EditionBundle, tier: "trusted" | "normal" | "occasional"): string | undefined =>
      text(explanation(paper, withReasons("news-2", [{ kind: "trust", sourceId: "valley-post", tier }])), "Trust");
    expect(trust(own, "trusted")).toBe("You count Valley Post as trusted, so its stories count for more.");
    expect(trust(own, "occasional")).toBe("You count Valley Post as occasional, so its stories count for less.");
    expect(trust(own, "normal")).toBe("You count Valley Post as normal: its stories count neither more nor less.");
    expect(trust(mixed, "occasional")).toBe(
      "The Morning Brief counts Valley Post as occasional, so its stories count for less.",
    );
    expect(trust(mixed, "normal")).toBe(
      "The Morning Brief counts Valley Post as normal: its stories count neither more nor less.",
    );
  });

  it("judges trust from the story alone in a bundle printed before the rules travelled with it", () => {
    const older: EditionBundle = { ...bundle, paper: { ...bundle.paper, rules: null } };
    const line = (tier: "trusted" | "normal"): string | undefined =>
      text(explanation(older, withReasons("news-2", [{ kind: "trust", sourceId: "valley-post", tier }])), "Trust");
    expect(line("normal")).toBe("Every source in The Morning Brief counts the same.");
    expect(line("trusted")).toBe("The Morning Brief counts Valley Post as trusted, so its stories count for more.");
  });

  it("says an older story filled a place, after the time it was published (spec 015)", () => {
    const filled = withReasons("news-2", [...story("news-2").reasons, { kind: "filled" }]);
    const lines = explanation(bundle, filled);
    expect(lines.map((line) => line.label)).toEqual([
      "Section",
      "Place",
      "Reported by",
      "Published",
      "Older story",
      "Trust",
    ]);
    expect(text(lines, "Older story")).toBe("There was room, and this paper hadn’t printed it yet.");
  });

  it("explains a report shown because the best source had its stories in the Section already", () => {
    const capped = withReasons("news-2", [
      { kind: "section", sectionId: "news", via: "source", sourceId: "harbour-courier" },
      { kind: "source_cap", sourceId: "harbour-courier" },
    ]);
    expect(explanation(bundle, capped).at(-1)).toEqual({
      label: "Source",
      text: "This is Valley Post’s report, because The Harbour Courier already has 2 stories in News.",
    });
  });

  it("leaves out a line whose reason is missing, or that names what the bundle cannot name", () => {
    expect(explanation(bundle, withReasons("news-2", [])).map((line) => line.label)).toEqual(["Place"]);
    const unnamed = withReasons("news-2", [
      { kind: "section", sectionId: "weather", via: "keyword", keyword: "rain" },
      { kind: "section", sectionId: "news", via: "source", sourceId: "nowhere" },
      { kind: "trust", sourceId: "nowhere", tier: "trusted" },
      { kind: "source_cap", sourceId: "nowhere" },
    ]);
    // The Paper's sources all count the same, so the trust line needs no name.
    expect(explanation(bundle, unnamed).map((line) => line.label)).toEqual(["Place", "Trust"]);
    const bySource = withReasons("news-2", [
      { kind: "section", sectionId: "news", via: "source", sourceId: "nowhere" },
    ]);
    expect(text(explanation(bundle, bySource), "Section")).toBeUndefined();
  });

  it("leaves out the place, the one source and the cap when the story's own source or Section cannot be named", () => {
    const stray: EditionItem = {
      ...story("news-2"),
      storyKey: "elsewhere",
      article: { ...story("news-2").article, sourceId: "nowhere" },
      reasons: [
        { kind: "coverage", sources: 1 },
        { kind: "source_cap", sourceId: "harbour-courier" },
      ],
    };
    expect(explanation(bundle, stray)).toEqual([]);
    const noSection: EditionBundle = {
      ...bundle,
      paper: { ...bundle.paper, sections: bundle.paper.sections.filter((section) => section.id !== "news") },
    };
    expect(text(explanation(noSection, story("news-2")), "Place")).toBeUndefined();
  });
});

describe("withChanges", () => {
  const own: EditionBundle = { ...bundle, paper: { ...bundle.paper, id: "yours" } };
  const changeable = (lines: ReturnType<typeof withChanges>): string[] =>
    lines.filter((line) => line.change !== undefined).map((line) => line.label);

  it("leads every line that comes from a rule to the story's Section, in the reader's own Paper", () => {
    const item = story("technology-1");
    const open = jest.fn();
    const lines = withChanges(own, item, explanation(own, item), open);
    expect(changeable(lines)).toEqual(["Section", "Place", "Trust"]);
    expect(lines[0]?.change?.label).toBe("Change Technology");
    lines[0]?.change?.onPress();
    expect(open).toHaveBeenCalledWith("technology");
  });

  it("says “your” in the reader's own Paper rather than its name", () => {
    const item = story("technology-1");
    const lines = explanation(own, item);
    expect(text(lines, "Section")).toMatch(/^In Technology, because your Technology section takes stories from /);
    expect(text(lines, "Trust")).toBe("Every source in your paper counts the same.");
  });

  it("says that one publisher can fill the front page's empty places, only in the reader's own Paper", () => {
    const words =
      "2 from one publisher. Places that would stay empty can go to more stories from one publisher, at most 2 from one source.";
    const lead = story("lead");
    expect(text(explanation(own, lead), "Place")).toContain(words);
    expect(rulesWords(own)?.shared.join(" ")).toContain(words);
    expect(text(explanation(bundle, lead), "Place")).not.toContain("stay empty");
    expect(rulesWords(bundle)?.shared.join(" ")).not.toContain("stay empty");
  });

  it("leaves the front page's place alone, which no Section's rule decides", () => {
    const item = story("lead");
    expect(changeable(withChanges(own, item, explanation(own, item), jest.fn()))).not.toContain("Place");
  });

  it("changes nothing in a Starter Paper, or for a story without a Section", () => {
    const item = story("technology-1");
    const lines = explanation(bundle, item);
    expect(withChanges(bundle, item, lines, jest.fn())).toBe(lines);
    const loose = withReasons("technology-1", []);
    expect(withChanges(own, loose, [], jest.fn())).toEqual([]);
  });
});

describe("ordinal", () => {
  it("writes ranks as they are said", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
      "23rd",
      "101st",
      "111th",
    ]);
  });
});

describe("rulesWords", () => {
  it("lists the fixture Paper's Sections with their budgets and sources, then the shared rules", () => {
    const words = rulesWords(bundle);
    expect(words?.title).toBe("The Morning Brief’s rules");
    expect(words?.subtitle).toBe("As this paper was printed.");
    expect(words?.sections).toEqual([
      { name: "News", budget: "Up to 6 stories", sources: "The Harbour Courier, Valley Post" },
      { name: "World", budget: "Up to 6 stories", sources: "Northgate Review, Atlas Dispatch" },
      { name: "Technology", budget: "Up to 5 stories", sources: "Meridian Weekly, Gridline, Open Streets Journal" },
      { name: "Sport", budget: "Up to 5 stories", sources: "Field and Stand, Touchline Weekly" },
      { name: "Culture", budget: "Up to 4 stories", sources: "Lantern Arts" },
    ]);
    expect(words?.shared).toEqual([
      "At most 2 stories from one source in a section.",
      "New stories come first. Places they leave go to stories from the last 3 days that the paper hadn’t printed.",
      "The front page takes a quarter of the stories, from 5 to 11: new before older, each time the highest-scoring from as many publishers as it can: at most 3 from one section and 2 from one publisher.",
      "A story counts for more the more of the paper’s sources report it, and the newer it is: its weight halves every 12 hours.",
      "Every source in The Morning Brief counts the same.",
    ]);
    expect(words?.closing).toBe(closingLine);
  });

  it("counts one story as one, says when a Section has no sources, and names trust when the tiers differ", () => {
    const rules = bundle.paper.rules;
    if (rules === null) {
      throw new Error("The fixture carries its rules");
    }
    const edited: EditionBundle = {
      ...bundle,
      paper: {
        ...bundle.paper,
        rules: {
          sections: rules.sections.map((section) =>
            section.sectionId === "sport" ? { ...section, budget: 1, sourceIds: [] } : section,
          ),
          sources: rules.sources.map((source, index) => (index === 0 ? { ...source, trust: "trusted" } : source)),
        },
      },
    };
    const words = rulesWords(edited);
    expect(words?.sections[3]).toEqual({ name: "Sport", budget: "Up to 1 story", sources: "No sources." });
    expect(words?.shared.at(-1)).toBe("Stories from The Harbour Courier count for more in The Morning Brief.");
    const own = rulesWords({ ...edited, paper: { ...edited.paper, id: ownPaperId } });
    expect(own?.shared.at(-1)).toBe(
      "A source you count as trusted counts for more, and one you count as occasional for less.",
    );
  });

  it("names the sources a Starter Paper counts for less", () => {
    const rules = bundle.paper.rules;
    if (rules === null) {
      throw new Error("The fixture carries its rules");
    }
    const sources = rules.sources.map((source, index) =>
      index < 2 ? { ...source, trust: "occasional" as const } : source,
    );
    const words = rulesWords({ ...bundle, paper: { ...bundle.paper, rules: { ...rules, sources } } });
    expect(words?.shared.at(-1)).toBe(
      "Stories from The Harbour Courier, Valley Post count for less in The Morning Brief.",
    );
  });

  it("is null for a bundle printed before the rules travelled with it", () => {
    expect(rulesWords({ ...bundle, paper: { ...bundle.paper, rules: null } })).toBeNull();
  });

  it("links to the rules by the Paper's name", () => {
    expect(rulesLinkLabel("The Morning Brief")).toBe("See The Morning Brief’s rules");
  });
});
