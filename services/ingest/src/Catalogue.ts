import type { LicenceMode } from "@slowpaper/db";

/** The Starter Papers available at launch (docs/02-product-spec.md, J1). The Local Gazette waits. */
export const starterPapers = [
  "morning-brief",
  "technology-ledger",
  "world-desk",
  "sports-pages",
  "culture-review",
] as const;
export type StarterPaper = (typeof starterPapers)[number];

export type CatalogueSource = {
  id: string;
  publisher: string;
  homepage: string;
  feedUrl: string;
  papers: StarterPaper[];
  language: string;
  licenceMode: LicenceMode;
  /** Where the licence mode comes from: the publisher's feed terms, or the feed itself carrying full text. */
  licenceEvidence: string;
  /** Items of the feed that the licence does not cover: one whose title or link matches is never stored. */
  leavesOut?: RegExp;
};
