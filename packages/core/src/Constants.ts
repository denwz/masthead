import type { TrustTier } from "./Domain.ts";

const hour = 60 * 60 * 1000;

/**
 * Every tunable number in edition assembly, as recorded in docs/specs/003-edition-assembly.md.
 * They are starting values (decision 5): a change here updates the table in the spec.
 */
export const constants = {
  /** Near-identical text: SimHash bits that may differ. */
  duplicateMaxHamming: 3,
  /** Same event: Jaccard similarity of significant terms. */
  clusterMinJaccard: 0.4,
  /** Same event: articles published at most this far apart. */
  clusterWindowMs: 36 * hour,
  /**
   * Same event, in the feeds a phone fetched (spec 022, item 7). Words count by how few stories hold them, and
   * headline words double, so this needs no word lists and works in any language written with spaces.
   */
  event: {
    /** Two stories join at this cosine similarity. */
    minSimilarity: 0.15,
    /** Two groups join when this share of the pairs between them are at least this similar. */
    groupShare: 0.6,
    groupSimilarity: 0.075,
    /** Shorter words don't count. */
    minLetters: 3,
    minSharedWords: 4,
    /** Of those, words from a headline that at most `tellingShare` of the stories hold, or `tellingStories`. */
    minTellingWords: 3,
    tellingShare: 0.12,
    tellingStories: 3,
    /** Letters compared: endings change a Turkish, Dutch or German word, its start doesn't. */
    wordLetters: 7,
    /** Some feeds hold whole stories: only the beginning is compared. */
    textCharacters: 400,
    /** From this share of capitals on a word is a name, and a headline is one that gives every word a capital. */
    nameCapitals: 0.8,
    /** A German word is a thing and no place when this share of its uses has an article: "in einem Wohnhaus". */
    thingArticles: 0.4,
    /** A headline with fewer long words doesn't show how it is written. */
    minLongWords: 3,
  },
  /** An event leads the paper only when a publisher wrote about it this recently (spec 022, item 7). */
  mainStoryMaxAgeMs: 24 * hour,
  /** The longest summary from a site we suggested (spec 022, item 5). */
  suggestedSummaryCharacters: 300,
  /** Candidates for a first Edition: articles first seen this long before the cutoff. */
  firstEditionLookbackMs: 24 * hour,
  /** An unprinted Story can fill a place new ones left for this long after it was first seen (spec 015). */
  fillLookbackMs: 72 * hour,
  /** How many of the Paper's last Editions a Story must not have been in to fill a place (spec 015). */
  editionsNotRepeated: 3,
  sectionMatch: { source: 1.0, keyword: 0.8 },
  trust: { trusted: 1.5, normal: 1.0, occasional: 0.5 } satisfies Record<TrustTier, number>,
  /** Recency halves every this long before the cutoff. */
  recencyHalfLifeMs: 12 * hour,
  /** Most Stories shown from one source in one Section. */
  storiesPerSourcePerSection: 2,
  /**
   * The Front Page takes this share of the Stories, from `min` to `max` (spec 016, item 8). `varied` caps come first;
   * a place they leave goes to a Story within the `most` caps, from a publisher that isn't on the page yet if there is one.
   * `perSource` holds for the places that one publisher may fill in the reader's own Paper (spec 015, item 6).
   */
  frontPage: {
    share: 1 / 4,
    min: 5,
    max: 11,
    varied: { perSection: 2, perPublisher: 1 },
    most: { perSection: 3, perPublisher: 2, perSource: 2 },
  },
} as const;
