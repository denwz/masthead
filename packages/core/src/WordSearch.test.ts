import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { EditionBundle } from "./Bundle.ts";
import { article } from "./testing/Builders.ts";
import {
  headlineWords,
  type HiddenWord,
  wordBetween,
  type WordSearch,
  wordSearchOf,
  wordSearchSize,
} from "./WordSearch.ts";

const canHide = new Set([
  "ocean",
  "robot",
  "robots",
  "garden",
  "voter",
  "voters",
  "planet",
  "music",
  "harvest",
  "bridge",
]);

const lists = { canHide, grim: new Set(["killed"]) };

type Headline = { title: string; sourceId?: string };

/** A paper with these headlines, the first on the Front Page. "site-nl" is in Dutch, "site" doesn't say. */
function paperWith(headlines: Headline[], rules = true): Pick<EditionBundle, "edition" | "paper"> {
  const items = headlines.map(({ title, sourceId = "ours" }, index) => ({
    storyKey: `${index}`,
    article: article({ id: `${index}`, title, sourceId }),
    score: 1,
    reasons: [],
  }));
  const feedOf = (language: string | null) => ({ feed: { language, missing: null } });
  const sources = [
    { sourceId: "ours" },
    { sourceId: "site-nl", ...feedOf("nl") },
    { sourceId: "site-uk", ...feedOf("en-GB") },
    { sourceId: "site", ...feedOf(null) },
  ].map((source) => ({ ...source, name: source.sourceId, trust: "normal" as const }));
  return {
    edition: {
      paperId: "paper-1",
      windowStart: 0,
      cutoff: 1,
      storyCount: items.length,
      nextDelivery: 2,
      frontPage: items.slice(0, 1),
      sections: [{ sectionId: "world", items: items.slice(1) }],
    },
    paper: {
      id: "paper-1",
      name: "The Test Paper",
      timezone: "Europe/London",
      sections: [{ id: "world", name: "World" }],
      rules: rules ? { sections: [], sources } : null,
    },
  };
}

describe("headlineWords", () => {
  it("takes a word of each headline in turn, and only those it may hide", () => {
    const bundle = paperWith([
      { title: "Robot finds an ocean under a planet" },
      { title: "War over" },
      { title: "A Garden’s music" },
    ]);
    assert.deepEqual(headlineWords(bundle, lists), ["robot", "garden", "ocean", "music", "planet"]);
  });

  it("takes no word twice, also not in another form", () => {
    const bundle = paperWith([{ title: "Voters and a voter" }, { title: "Robots" }, { title: "The robot" }]);
    assert.deepEqual(headlineWords(bundle, lists), ["voters", "robots"]);
  });

  it("stops at eight", () => {
    const title = "Ocean robot garden voter planet music harvest bridge castle";
    assert.equal(
      headlineWords(paperWith([{ title }]), { ...lists, canHide: new Set([...canHide, "castle"]) }).length,
      8,
    );
  });

  it("leaves out headlines in another language, or from a source that doesn't say which", () => {
    const headlines = [
      { title: "De robot", sourceId: "site-nl" },
      { title: "Planet", sourceId: "site" },
      { title: "The garden", sourceId: "site-uk" },
      { title: "The ocean" },
    ];
    assert.deepEqual(headlineWords(paperWith(headlines), lists), ["garden", "ocean"]);
  });

  it("takes nothing from a grim headline", () => {
    const headlines = [{ title: "Two killed near a garden bridge" }, { title: "The ocean" }];
    assert.deepEqual(headlineWords(paperWith(headlines), lists), ["ocean"]);
  });

  it("takes no part of a word with an accent for a word", () => {
    const titles = ["The océan", "Mus\u00edcmusic", "An oce\u0301an robot"].map((title) => ({ title }));
    assert.deepEqual(headlineWords(paperWith(titles), lists), ["robot"]);
  });

  it("reads a paper from before the rules travelled with it", () => {
    assert.deepEqual(headlineWords(paperWith([{ title: "The ocean" }], false), lists), ["ocean"]);
  });
});

const words = ["ocean", "robots", "garden", "voters", "planet", "music", "harvest", "bridge"];

function made(seed: string, never: string[] = [], from = words): WordSearch {
  const search = wordSearchOf(from, seed, never);
  assert.ok(search);
  return search;
}

const read = ({ letters }: WordSearch, { squares }: Pick<HiddenWord, "squares">): string =>
  squares.map((square) => letters[square]).join("");

/** Every line of the squares, in the four directions that words run. */
function linesOf({ letters }: WordSearch): string[] {
  const size = wordSearchSize;
  const at = (row: number, column: number): string =>
    row >= 0 && row < size && column >= 0 && column < size ? (letters[row * size + column] as string) : "";
  const all = Array.from({ length: 3 * size }, (_, index) => index - size);
  const along = Array.from({ length: size }, (_, index) => index);
  return all.flatMap((line) => [
    along.map((step) => at(line, step)).join(""),
    along.map((step) => at(step, line)).join(""),
    along.map((step) => at(line + step, step)).join(""),
    along.map((step) => at(line - step, step)).join(""),
  ]);
}

describe("wordSearchOf", () => {
  const seeds = Array.from({ length: 60 }, (_, index) => `2027-01-${index} paper`);

  it("hides the words where it says, in alphabetical order, with a letter on every square", () => {
    for (const seed of seeds) {
      const search = made(seed);
      assert.match(search.letters, /^[A-Z]{81}$/);
      assert.ok(search.words.length >= 6);
      search.words.forEach((hidden) => assert.equal(read(search, hidden), hidden.word));
      const found = search.words.map(({ word }) => word);
      assert.deepEqual(found, [...found].sort());
    }
  });

  it("is the same each time for one paper, and another for the next", () => {
    assert.deepEqual(made("2027-01-02 paper"), made("2027-01-02 paper"));
    assert.notEqual(made("2027-01-02 paper").letters, made("2027-01-03 paper").letters);
  });

  it("has each word once", () => {
    for (const seed of seeds) {
      const search = made(seed);
      const lines = linesOf(search);
      search.words.forEach(({ word }) => assert.equal(lines.filter((line) => line.includes(word)).length, 1, word));
    }
  });

  it("never has by chance what may not stand there, also not backwards", () => {
    const never = ["ton", "sea", "red", "ant"];
    const either = /TON|NOT|SEA|AES|RED|DER|ANT|TNA/;
    const withChance = (from: string[]): string[] =>
      seeds.filter((seed) => linesOf(made(seed, from)).some((line) => either.test(line)));
    assert.ok(withChance([]).length > 0);
    assert.deepEqual(withChance(never), []);
  });

  it("still hides a word that holds such letters backwards", () => {
    assert.ok(made("2027-01-02 paper", ["tsev"]).words.some(({ word }) => word === "HARVEST"));
  });

  it("puts an X where none of its own letters may stand", () => {
    const { letters } = made("2027-01-02 paper", [], [..."abcdef"]);
    assert.equal([...letters].sort().join(""), `ABCDEF${"X".repeat(75)}`);
  });

  it("is none with fewer than six words, also when there was no room for the others", () => {
    assert.equal(wordSearchOf(words.slice(0, 5), "2027-01-02", []), null);
    const long = Array.from({ length: 40 }, (_, index) => String.fromCharCode(97 + (index % 26)).repeat(9));
    assert.equal(wordSearchOf(long, "2027-01-02", []), null);
  });
});

describe("wordBetween", () => {
  const search: WordSearch = { letters: "", words: [{ word: "OCEAN", squares: [0, 1, 2, 3, 4] }] };

  it("finds the word from either end", () => {
    assert.equal(wordBetween(search, 0, 4), "OCEAN");
    assert.equal(wordBetween(search, 4, 0), "OCEAN");
  });

  it("finds nothing between other squares", () => {
    assert.equal(wordBetween(search, 0, 3), null);
    assert.equal(wordBetween(search, 0, 0), null);
  });
});
