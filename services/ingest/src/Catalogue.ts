import type { Licence } from "@slowpaper/core";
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

/** What allows a source's whole stories in the paper (docs/specs/014-full-stories.md). */
export type FullTextTerms = {
  /** Printed at the end of each story, as in "printed here in full under CC BY 4.0", with its link. */
  licence: Licence;
  /** Which part of the feed carries the whole story: its content, or its description. */
  textIn: "content" | "description";
  /** Authors whose stories the licence doesn't cover, such as guests: their text is not taken. */
  notBy?: RegExp;
};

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
  /**
   * Items of the feed we can't print, such as those its licence doesn't cover or in another language: one whose title,
   * link or standfirst matches is never stored.
   */
  leavesOut?: RegExp;
  /** What the feed is read for: an item is stored only if its title or standfirst matches. */
  keepsOnly?: RegExp;
  /**
   * Its items are an archive's records: the excerpt is only the record's own words, without where it is filed or its
   * title once more.
   */
  archiveRecords?: true;
  /** The licence of its pictures asks for more than we print, so none is stored. Its stories stay. */
  withoutPictures?: true;
  /** Given for a `feed_full_text` source, and for no other. */
  fullText?: FullTextTerms;
};
