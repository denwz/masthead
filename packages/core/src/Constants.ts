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
  frontPage: { size: 5, perSection: 2, perSource: 1 },
} as const;
