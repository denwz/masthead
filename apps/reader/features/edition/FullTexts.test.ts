import { describe, expect, it, jest } from "@jest/globals";
import { type EditionBundle, type FullText, parseEditionBundle, parseFullTexts, printedStory } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";

import type { FetchedJson } from "./EditionSource";
import { fullTextOf, keepFullTexts, rememberSavedTexts, showFullTexts } from "./FullTexts";
import fixtureTexts from "./FullTextsFixture.json";

const parsed = parseEditionBundle(fixture);
const bundle = (parsed.ok ? parsed.bundle : null) as EditionBundle;
const lead = fixtureTexts.texts.lead;

function dependencies(fetched: FetchedJson, saved: string | null = null) {
  let file = saved;
  const log = jest.fn();
  const note = jest.fn();
  return {
    textsStore: {
      read: async () => file,
      write: async (json: string) => {
        file = json;
      },
    },
    fetchTexts: jest.fn(async (_textsPath: string) => fetched),
    log,
    note,
  };
}

const arrived: FetchedJson = {
  kind: "fetched",
  json: { version: 1, texts: { lead, "a-story-of-another-paper": lead } },
};

describe("the fixture's full texts", () => {
  it("have the whole text of the lead, which opens with its standfirst", () => {
    const texts = parseFullTexts(fixtureTexts);
    const article = bundle.edition.frontPage[0]?.article;
    expect(article?.id).toBe("lead");
    const text = (texts.ok ? texts.texts.texts.lead : undefined) as FullText;
    expect(printedStory(article as NonNullable<typeof article>, text).standfirst).toBeNull();
  });
});

describe("keepFullTexts", () => {
  it("fetches and saves only the texts of the stories the Edition prints, once", async () => {
    const deps = dependencies(arrived);
    const first = await keepFullTexts(bundle, deps);
    expect(first?.texts).toEqual({ lead });
    expect(deps.fetchTexts).toHaveBeenCalledWith(bundle.textsPath as string);

    expect(await keepFullTexts(bundle, deps)).toEqual(first);
    expect(deps.fetchTexts).toHaveBeenCalledTimes(1);
  });

  it("fetches another Edition's texts in place of the saved ones", async () => {
    const deps = dependencies(arrived);
    await keepFullTexts(bundle, deps);
    const next = await keepFullTexts({ ...bundle, textsPath: "papers/full-texts/next.json" }, deps);
    expect(next?.textsPath).toBe("papers/full-texts/next.json");
    expect(deps.fetchTexts).toHaveBeenCalledTimes(2);
  });

  it("asks for nothing when the Edition has no full texts", async () => {
    const deps = dependencies(arrived);
    expect(await keepFullTexts({ ...bundle, textsPath: null }, deps)).toBeNull();
    expect(deps.fetchTexts).not.toHaveBeenCalled();
  });

  it("does without them when they can't be had, and logs only what should not happen", async () => {
    const offline = dependencies({ kind: "offline", cause: "no network" });
    const missing = dependencies({ kind: "failed", reason: "answered 404", missing: true });
    for (const deps of [offline, missing]) {
      expect(await keepFullTexts(bundle, deps)).toBeNull();
      expect(deps.note).toHaveBeenCalledTimes(1);
      expect(deps.log).not.toHaveBeenCalled();
    }
    const unusable = dependencies({ kind: "fetched", json: { version: 2 } });
    expect(await keepFullTexts(bundle, unusable)).toBeNull();
    expect(unusable.log).toHaveBeenCalledTimes(1);
  });

  it("fetches afresh when the saved file can't be read, and still gives texts it can't save", async () => {
    for (const saved of ["{", '{"version":2}']) {
      const deps = dependencies(arrived, saved);
      expect((await keepFullTexts(bundle, deps))?.texts).toEqual({ lead });
      expect(deps.log).toHaveBeenCalledTimes(1);
    }
    const full = dependencies(arrived);
    full.textsStore.write = async () => {
      throw new Error("Disk full");
    };
    expect((await keepFullTexts(bundle, full))?.texts).toEqual({ lead });
    expect(full.log).toHaveBeenCalledWith("The full texts could not be saved for offline reading", expect.any(Error));
  });
});

describe("the full texts in memory", () => {
  it("are those of the Edition on screen, and stay when the next can't be had", async () => {
    expect(fullTextOf({ id: "lead" })).toBeNull();
    const deps = dependencies(arrived);
    await showFullTexts(bundle, deps);
    await showFullTexts(bundle, deps);
    expect(deps.fetchTexts).toHaveBeenCalledTimes(1);
    expect(fullTextOf({ id: "lead" })).toEqual(lead);
    expect(fullTextOf({ id: "news-1" })).toBeNull();

    await showFullTexts({ ...bundle, textsPath: "other.json" }, dependencies({ kind: "offline", cause: "" }));
    await rememberSavedTexts({ read: async () => null, write: async () => undefined });
    expect(fullTextOf({ id: "lead" })).toEqual(lead);
  });

  it("stay those of the Edition on screen when the one before it answers late", async () => {
    let answer: (fetched: FetchedJson) => void = () => undefined;
    const slow = {
      ...dependencies(arrived),
      fetchTexts: () =>
        new Promise<FetchedJson>((resolve) => {
          answer = resolve;
        }),
    };
    const before = showFullTexts({ ...bundle, textsPath: "before.json" }, slow);
    await showFullTexts({ ...bundle, textsPath: "now.json" }, dependencies(arrived));
    answer({ kind: "fetched", json: { version: 1, texts: {} } });
    await before;
    expect(fullTextOf({ id: "lead" })).toEqual(lead);
  });
});
