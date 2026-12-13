import { constants } from "./Constants.ts";
import type { TrustTier } from "./Domain.ts";

/** What a Story's score depends on: all of it the reader's own settings, the articles and time. */
export type StoryFactors = {
  via: keyof typeof constants.sectionMatch;
  /** The best trust tier among the Paper's sources covering the Story. */
  trust: TrustTier;
  newestPublishedAt: number;
  /** How many of the Paper's sources cover the Story. */
  sources: number;
};

/** Section match × trust × recency × coverage breadth (spec 003, item 6). */
export function scoreStory(factors: StoryFactors, cutoff: number): number {
  const age = Math.max(0, cutoff - factors.newestPublishedAt);
  return (
    constants.sectionMatch[factors.via] *
    constants.trust[factors.trust] *
    0.5 ** (age / constants.recencyHalfLifeMs) *
    (1 + Math.log2(factors.sources))
  );
}
