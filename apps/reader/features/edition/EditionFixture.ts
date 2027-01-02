import fixtureBundle from "@slowpaper/core/fixtures/EditionBundle.json";
import {
  noWholeStories,
  type PublishedSiteLists,
  siteListsVersion,
  type StoryPool,
  storyPoolVersion,
  withdrawnFacts,
} from "@slowpaper/core";

import type { FetchedJson } from "./EditionSource";
import fixtureTexts from "./FullTextsFixture.json";

/** The Paper the made-up fixture Edition belongs to. */
export const fixturePaperId = fixtureBundle.paper.id;

/** What a development build without a server prints: the fixture Edition for its Paper, none for the others. */
export function fixtureEdition(paperId: string): FetchedJson {
  return paperId === fixturePaperId
    ? { kind: "fetched", json: fixtureBundle }
    : { kind: "offline", cause: `The fixture has no Edition of ${paperId}` };
}

export function fetchFixtureTexts(): FetchedJson {
  return { kind: "fetched", json: fixtureTexts };
}

/**
 * A pool made from the made-up fixture Edition, so a development build without a server prints the reader's
 * own Paper from the same stories the fixture Edition shows.
 */
export function fixturePool(): StoryPool {
  const items = [
    ...fixtureBundle.edition.frontPage,
    ...fixtureBundle.edition.sections.flatMap((section) => section.items),
  ];
  return {
    version: storyPoolVersion,
    date: fixtureBundle.date,
    cutoff: fixtureBundle.edition.cutoff,
    sources: Object.fromEntries(fixtureBundle.paper.rules.sources.map((source) => [source.sourceId, source.name])),
    stories: items.map((item) => ({ key: item.storyKey, articles: [item.article] })),
    textsPath: fixtureBundle.textsPath,
    declinedSites: [],
    noWholeStories,
    withdrawnFacts,
    sitesWithoutPictures: [],
    siteLists: null,
  };
}

/** Made-up sites for one country, for a development build without published Editions. */
export const fixtureSiteLists: PublishedSiteLists = {
  version: siteListsVersion,
  name: "fixture",
  countries: {
    NL: [
      { name: "Havenpost", about: "Public broadcaster", language: "nl", small: false, ticked: true },
      { name: "De Dijk", about: "National newspaper", language: "nl", small: false, ticked: true },
      { name: "The Canal Times", about: "National", language: "en", small: false, ticked: false },
      { name: "Het Eiland", about: "Regional, the islands", language: "nl", small: true, ticked: false },
    ].map((site, index) => ({
      ...site,
      url: `https://site-${index + 1}.example/rss`,
      publisher: site.name,
      termsRead: "2027-01-01",
    })),
  },
};
