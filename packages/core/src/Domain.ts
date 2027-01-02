/**
 * The domain of a Paper and its Editions (docs/02-product-spec.md §1). Times are epoch milliseconds.
 * Nothing here records what readers clicked, read or shared, or any sponsor: those signals must never
 * reach edition assembly (§4), so there is no field to put them in.
 */

export const trustTiers = ["trusted", "normal", "occasional"] as const;
export type TrustTier = (typeof trustTiers)[number];

/**
 * A feed the reader added by its address (docs/specs/017-add-your-own-sources.md). Only the reader's phone fetches
 * it: the address, name and language never leave the phone.
 */
export type ReaderFeed = {
  url: string;
  name: string;
  /** A language tag, such as "tr"; null when neither the feed nor the reader said. */
  language: string | null;
  /** True for a site we suggested and the reader ticked (docs/specs/022-news-from-your-country.md, item 5). */
  suggested?: true;
  /** Who publishes a site we suggested, so that two of its sites count as one (spec 022, item 7). */
  publisher?: string;
};

/** One of the reader's sources, with the trust they gave it and, optionally, the Section it feeds. */
export type PaperSource = {
  sourceId: string;
  trust: TrustTier;
  sectionId: string | null;
  /** Only on a source the reader added themselves. */
  feed?: ReaderFeed;
};

/** A part of the Paper. Its position is its place in `Paper.sections`. */
export type Section = {
  id: string;
  name: string;
  /** Most stories the Section holds, Front Page stories included. */
  budget: number;
};

export type Rule =
  | { kind: "exclude_keyword"; keyword: string }
  | { kind: "mute_source"; sourceId: string }
  | { kind: "section_keyword"; sectionId: string; keyword: string };

export type Paper = {
  id: string;
  name: string;
  sections: Section[];
  sources: PaperSource[];
  rules: Rule[];
  /** Local time of day, "HH:MM". */
  deliveryTime: string;
  /** IANA time zone, such as "Europe/London". */
  timezone: string;
};

/** One publisher's piece, as services/ingest stores it. */
export type Article = {
  id: string;
  sourceId: string;
  canonicalUrl: string;
  title: string;
  standfirst: string | null;
  excerptTruncated: boolean;
  byline: string | null;
  imageUrl: string | null;
  imageWidth: number | null;
  publishedAt: number;
  firstSeenAt: number;
};

/** A single news event and the Articles that cover it. Its key is its earliest Article's id. */
export type Story = {
  key: string;
  articles: Article[];
  /** All there is about its event, also what it leaves out as told before (spec 022, item 7). Only when there is more. */
  event?: Article[];
};

/** Why an item is in the Edition. Structured, so the client writes the words. */
export type Reason =
  | { kind: "section"; sectionId: string; via: "source"; sourceId: string }
  | { kind: "section"; sectionId: string; via: "keyword"; keyword: string }
  | { kind: "trust"; sourceId: string; tier: TrustTier }
  | { kind: "coverage"; sources: number }
  /**
   * Other publishers in the Paper that have the event, a source of each. `leads` when that made it the main story,
   * which also shows its newest report (spec 022, item 7).
   */
  | { kind: "event"; alsoIn: string[]; leads?: true }
  /** The newest article's time, never later than when it was first seen. */
  | { kind: "recency"; newestPublishedAt: number }
  /** The best source already had its 2 Stories in this Section, so another source's article is shown. */
  | { kind: "source_cap"; sourceId: string }
  /** An older story in a place new ones left, which the Paper hadn't printed (spec 015). */
  | { kind: "filled" }
  | { kind: "front_page"; rank: number };

export type EditionItem = {
  storyKey: string;
  /** The Article shown for the Story, chosen by the reader's trust and the Article's quality; the newest for a main story. */
  article: Article;
  score: number;
  reasons: Reason[];
};

export type EditionSection = {
  sectionId: string;
  items: EditionItem[];
};

/** One dated, finite issue of a Paper. */
export type Edition = {
  paperId: string;
  /** Articles first seen after this and up to the cutoff were new. */
  windowStart: number;
  cutoff: number;
  frontPage: EditionItem[];
  sections: EditionSection[];
  storyCount: number;
  /** When the next Edition is delivered, for the end of the Edition. */
  nextDelivery: number;
};
