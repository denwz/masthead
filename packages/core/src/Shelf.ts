import { type EditionBundle, paperDay } from "./Bundle.ts";
import { checked, fail, listAt, nullableNumber, nullableText, objectAt, text, textAt } from "./Parse.ts";
import type { StarterPaper } from "./StarterPapers.ts";
import { isUsableStandfirst } from "./Text.ts";

export const shelfVersion = 1;

/** How many headlines a mini front page prints under its lead. */
export const shelfNextCount = 2;

/** A Paper's front page as the shelf draws it: the lead in full, and the next headlines. */
export type ShelfFrontPage = {
  /** The Edition's date, "YYYY-MM-DD", which is an earlier day when the Paper had nothing new since. */
  date: string;
  /** The Edition's cutoff, so the phone can date it where the reader is (spec 010, item 5); null on older shelves. */
  cutoff: number | null;
  lead: { headline: string; standfirst: string | null; source: string; imageUrl: string | null };
  next: string[];
};

export type ShelfEntry = {
  paperId: string;
  name: string;
  /** Null until the Paper has printed an Edition with stories. */
  frontPage: ShelfFrontPage | null;
};

/** `papers/shelf.json` (docs/specs/007-starter-papers.md, item 3): every Starter Paper, in shelf order. */
export type Shelf = { version: typeof shelfVersion; entries: ShelfEntry[] };

export type ParsedShelf = { ok: true; shelf: Shelf } | { ok: false; reason: string };

/** The front page an Edition puts on the shelf, or null when it printed no stories. */
export function shelfFrontPage(bundle: EditionBundle): ShelfFrontPage | null {
  const [lead, ...rest] = bundle.edition.frontPage;
  if (lead === undefined) {
    return null;
  }
  const { article } = lead;
  return {
    date: paperDay(bundle),
    cutoff: bundle.edition.cutoff,
    lead: {
      headline: article.title,
      standfirst: isUsableStandfirst(article) ? article.standfirst : null,
      source: bundle.sources[article.sourceId] as string,
      imageUrl: article.imageUrl,
    },
    next: rest.slice(0, shelfNextCount).map((item) => item.article.title),
  };
}

/**
 * The shelf after a delivery run: each Paper's newest Edition, and where that Edition printed nothing (or
 * there is none), the front page the shelf already had for it, with its own date (decision 11).
 */
export function printShelf(
  papers: readonly StarterPaper[],
  latest: ReadonlyMap<string, EditionBundle>,
  previous: Shelf | null,
): Shelf {
  const before = new Map(previous?.entries.map((entry) => [entry.paperId, entry.frontPage]));
  return {
    version: shelfVersion,
    entries: papers.map((paper) => {
      const bundle = latest.get(paper.id);
      const fresh = bundle === undefined ? null : shelfFrontPage(bundle);
      return { paperId: paper.id, name: paper.name, frontPage: fresh ?? before.get(paper.id) ?? null };
    }),
  };
}

function parseFrontPage(value: unknown, path: string): ShelfFrontPage | null {
  if (value === null) {
    return null;
  }
  const fields = objectAt(value, path);
  const date = text(fields, "date", path);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return fail(`${path}.date ${date}`, "is not a date");
  }
  const leadPath = `${path}.lead`;
  const lead = objectAt(fields.lead, leadPath);
  return {
    date,
    cutoff: fields.cutoff === undefined ? null : nullableNumber(fields, "cutoff", path),
    lead: {
      headline: text(lead, "headline", leadPath),
      standfirst: nullableText(lead, "standfirst", leadPath),
      source: text(lead, "source", leadPath),
      imageUrl: nullableText(lead, "imageUrl", leadPath),
    },
    next: listAt(fields.next, `${path}.next`).map((headline, index) => textAt(headline, `${path}.next[${index}]`)),
  };
}

function parseEntry(value: unknown, path: string): ShelfEntry {
  const fields = objectAt(value, path);
  return {
    paperId: text(fields, "paperId", path),
    name: text(fields, "name", path),
    frontPage: parseFrontPage(fields.frontPage, `${path}.frontPage`),
  };
}

function parseShelfJson(value: unknown): Shelf {
  const fields = objectAt(value, "shelf");
  if (fields.version !== shelfVersion) {
    return fail(`shelf.version ${String(fields.version)}`, `is not ${shelfVersion}`);
  }
  return {
    version: shelfVersion,
    entries: listAt(fields.entries, "shelf.entries").map((entry, index) =>
      parseEntry(entry, `shelf.entries[${index}]`),
    ),
  };
}

/** Checks a shelf file without throwing: the shelf it describes, or the reason it cannot be used. */
export function parseShelf(json: unknown): ParsedShelf {
  const parsed = checked(() => parseShelfJson(json));
  return parsed.ok ? { ok: true, shelf: parsed.value } : parsed;
}
