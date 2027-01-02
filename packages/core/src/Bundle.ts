import type { Article, Edition, EditionItem, EditionSection, Paper, Reason, TrustTier } from "./Domain.ts";
import { noWholeStories } from "./DeclinedSites.ts";
import { withdrawnFacts } from "./DidYouKnow.ts";
import { trustTiers } from "./Domain.ts";
import { type MissingFeed, missingFeedKinds } from "./ReaderFeeds.ts";
import {
  checked,
  fail,
  type Fields,
  flag,
  listAt,
  nullableNumber,
  nullableText,
  number,
  objectAt,
  namesAt,
  text,
  textAt,
} from "./Parse.ts";

export const editionBundleVersion = 1;

/**
 * The Paper's rules as this Edition was printed with them (docs/specs/008-why-is-this-here.md, item 5): each
 * Section's budget and sources, in the Paper's order, and every source of the Paper with its name and trust.
 */
export type PrintedRules = {
  sections: { sectionId: string; budget: number; sourceIds: string[] }[];
  sources: { sourceId: string; name: string; trust: TrustTier; feed?: PrintedFeed }[];
};

/**
 * What the paper says of a source the reader added: its language, why today's paper has nothing from it, and whether
 * it was ticked on a list of ours (spec 022) instead of typed in.
 */
export type PrintedFeed = { language: string | null; missing: MissingFeed | null; suggested?: true };

/**
 * The JSON an Edition travels in (docs/specs/004-reader-edition.md, item 1): the Edition itself, with its
 * reasons, and what the app needs to print it.
 */
export type EditionBundle = {
  version: typeof editionBundleVersion;
  /** The Edition's date in the Paper's timezone, "YYYY-MM-DD". */
  date: string;
  /**
   * The day the reader reads on it, when that isn't `date`: printed before that day's own paper, which still has to
   * come, it is kept under the day before (docs/specs/021-your-whole-morning.md, step 3).
   */
  printedOn?: string;
  /** When the reader printed it themselves (step 3). Other Editions arrive at the delivery time. */
  printedAt?: number;
  paper: {
    id: string;
    name: string;
    timezone: string;
    sections: { id: string; name: string }[];
    /** Null in bundles printed before the rules travelled with them. */
    rules: PrintedRules | null;
  };
  /** The display name of each source the Edition prints, by source id. */
  sources: Record<string, string>;
  edition: Edition;
  /** Where the full texts of its stories are in storage (spec 014); null when it has none. */
  textsPath: string | null;
  /** Publishers whose stories open on their own site (spec 024, item 4). */
  noWholeStories: readonly string[];
  /** Facts that turned out to be wrong, by id (spec 023, item 1). */
  withdrawnFacts: readonly string[];
};

/** A usable bundle names the kinds of reason it left out, so a newer reason never makes an Edition unreadable. */
export type ParsedEditionBundle =
  { ok: true; bundle: EditionBundle; unknownReasons: string[] } | { ok: false; reason: string };

/** The day a paper says it is for. */
export function paperDay({ date, printedOn = date }: Pick<EditionBundle, "date" | "printedOn">): string {
  return printedOn;
}

/** The cutoff's calendar date where the Paper is read. */
export function editionDate(cutoff: number, timezone: string): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(new Date(cutoff)).map((part) => [part.type, part.value]),
  ) as Record<string, string>;
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Every story of an Edition, the Front Page first. */
export function itemsOf(edition: Edition): EditionItem[] {
  return [...edition.frontPage, ...edition.sections.flatMap((section) => section.items)];
}

/** The story the Edition holds under this key, from the Front Page or any Section; null when it holds none. */
export function findEditionItem(bundle: EditionBundle, storyKey: string): EditionItem | null {
  return itemsOf(bundle.edition).find((item) => item.storyKey === storyKey) ?? null;
}

/** Packs an Edition for the app. Every source it prints must have a display name. */
export function toEditionBundle(
  paper: Paper,
  edition: Edition,
  sourceNames: Readonly<Record<string, string>>,
  missing: Readonly<Record<string, MissingFeed>> = {},
): EditionBundle {
  const nameOf = (sourceId: string): string => {
    const name = sourceNames[sourceId];
    if (name === undefined) {
      throw new Error(`No display name for source ${sourceId}.`);
    }
    return name;
  };
  const sources: Record<string, string> = {};
  for (const { article } of itemsOf(edition)) {
    sources[article.sourceId] = nameOf(article.sourceId);
  }
  const rules: PrintedRules = {
    sections: paper.sections.map((section) => ({
      sectionId: section.id,
      budget: section.budget,
      sourceIds: paper.sources.filter((entry) => entry.sectionId === section.id).map((entry) => entry.sourceId),
    })),
    sources: paper.sources.map((entry) => ({
      sourceId: entry.sourceId,
      name: nameOf(entry.sourceId),
      trust: entry.trust,
      ...(entry.feed === undefined
        ? {}
        : {
            feed: {
              language: entry.feed.language,
              missing: missing[entry.sourceId] ?? null,
              ...(entry.feed.suggested === true ? { suggested: true } : {}),
            },
          }),
    })),
  };
  return {
    version: editionBundleVersion,
    date: editionDate(edition.cutoff, paper.timezone),
    paper: {
      id: paper.id,
      name: paper.name,
      timezone: paper.timezone,
      sections: paper.sections.map((section) => ({ id: section.id, name: section.name })),
      rules,
    },
    sources,
    edition,
    textsPath: null,
    noWholeStories,
    withdrawnFacts,
  };
}

/** Null in files printed before full texts travelled with them. */
export function parseTextsPath(fields: Fields, path: string): string | null {
  return fields.textsPath === undefined ? null : nullableText(fields, "textsPath", path);
}

function trustTierAt(value: unknown, path: string): TrustTier {
  const tier = trustTiers.find((candidate) => candidate === value);
  return tier ?? fail(`${path} ${String(value)}`, "is not a trust tier");
}

/** A reason of a kind this app does not read comes back as that kind, for the caller to leave out (spec 008, item 6). */
function parseReason(value: unknown, path: string): Reason | string {
  const fields = objectAt(value, path);
  const kind = text(fields, "kind", path);
  switch (kind) {
    case "section": {
      const sectionId = text(fields, "sectionId", path);
      if (fields.via === "source") {
        return { kind, sectionId, via: "source", sourceId: text(fields, "sourceId", path) };
      }
      if (fields.via === "keyword") {
        return { kind, sectionId, via: "keyword", keyword: text(fields, "keyword", path) };
      }
      return fail(`${path}.via ${String(fields.via)}`, "is not a way a Section matches");
    }
    case "trust":
      return { kind, sourceId: text(fields, "sourceId", path), tier: trustTierAt(fields.tier, `${path}.tier`) };
    case "coverage":
      return { kind, sources: number(fields, "sources", path) };
    case "event":
      return {
        kind,
        alsoIn: listAt(fields.alsoIn, `${path}.alsoIn`).map((entry, index) =>
          textAt(entry, `${path}.alsoIn[${index}]`),
        ),
        ...(fields.leads === true ? { leads: true } : {}),
      };
    case "recency":
      return { kind, newestPublishedAt: number(fields, "newestPublishedAt", path) };
    case "source_cap":
      return { kind, sourceId: text(fields, "sourceId", path) };
    case "filled":
      return { kind };
    case "front_page":
      return { kind, rank: number(fields, "rank", path) };
    default:
      return kind;
  }
}

export function parseArticle(value: unknown, path: string): Article {
  const fields = objectAt(value, path);
  return {
    id: text(fields, "id", path),
    sourceId: text(fields, "sourceId", path),
    canonicalUrl: text(fields, "canonicalUrl", path),
    title: text(fields, "title", path),
    standfirst: nullableText(fields, "standfirst", path),
    excerptTruncated: flag(fields, "excerptTruncated", path),
    byline: nullableText(fields, "byline", path),
    imageUrl: nullableText(fields, "imageUrl", path),
    imageWidth: nullableNumber(fields, "imageWidth", path),
    publishedAt: number(fields, "publishedAt", path),
    firstSeenAt: number(fields, "firstSeenAt", path),
  };
}

/** Kinds of reason left out while parsing one bundle. */
type UnknownKinds = Set<string>;

function parseItem(value: unknown, path: string, unknown: UnknownKinds): EditionItem {
  const fields = objectAt(value, path);
  const reasons: Reason[] = [];
  for (const [index, entry] of listAt(fields.reasons, `${path}.reasons`).entries()) {
    const reason = parseReason(entry, `${path}.reasons[${index}]`);
    if (typeof reason === "string") {
      unknown.add(reason);
    } else {
      reasons.push(reason);
    }
  }
  return {
    storyKey: text(fields, "storyKey", path),
    article: parseArticle(fields.article, `${path}.article`),
    score: number(fields, "score", path),
    reasons,
  };
}

function parseItems(value: unknown, path: string, unknown: UnknownKinds): EditionItem[] {
  return listAt(value, path).map((item, index) => parseItem(item, `${path}[${index}]`, unknown));
}

function parsePrintedFeed(value: unknown, path: string): PrintedFeed {
  const fields = objectAt(value, path);
  const missing = nullableText(fields, "missing", path);
  return {
    language: nullableText(fields, "language", path),
    missing:
      missing === null
        ? null
        : (missingFeedKinds.find((kind) => kind === missing) ??
          fail(`${path}.missing ${missing}`, "is not a reason a feed is missing")),
    ...(fields.suggested === true ? { suggested: true } : {}),
  };
}

function parseRules(value: unknown, sections: { id: string }[]): PrintedRules | null {
  // Null when a bundle without rules was read and written again.
  if (value === undefined || value === null) {
    return null;
  }
  const path = "bundle.paper.rules";
  const fields = objectAt(value, path);
  const sources = listAt(fields.sources, `${path}.sources`).map((entry, index) => {
    const sourcePath = `${path}.sources[${index}]`;
    const sourceFields = objectAt(entry, sourcePath);
    return {
      sourceId: text(sourceFields, "sourceId", sourcePath),
      name: text(sourceFields, "name", sourcePath),
      trust: trustTierAt(sourceFields.trust, `${sourcePath}.trust`),
      ...(sourceFields.feed === undefined ? {} : { feed: parsePrintedFeed(sourceFields.feed, `${sourcePath}.feed`) }),
    };
  });
  const known = new Set(sources.map((source) => source.sourceId));
  const ruleSections = listAt(fields.sections, `${path}.sections`);
  if (ruleSections.length !== sections.length) {
    return fail(`${path}.sections`, `has ${ruleSections.length} Sections, not the Paper's ${sections.length}`);
  }
  return {
    sections: ruleSections.map((entry, index) => {
      const sectionPath = `${path}.sections[${index}]`;
      const sectionFields = objectAt(entry, sectionPath);
      const sectionId = text(sectionFields, "sectionId", sectionPath);
      const expected = (sections[index] as { id: string }).id;
      if (sectionId !== expected) {
        return fail(`${sectionPath}.sectionId ${sectionId}`, `is not the Paper's Section ${expected}`);
      }
      const sourceIds = listAt(sectionFields.sourceIds, `${sectionPath}.sourceIds`).map((sourceId, sourceIndex) => {
        const sourceIdPath = `${sectionPath}.sourceIds[${sourceIndex}]`;
        const id = textAt(sourceId, sourceIdPath);
        return known.has(id) ? id : fail(`${sourceIdPath} ${id}`, `has no entry in ${path}.sources`);
      });
      return { sectionId, budget: number(sectionFields, "budget", sectionPath), sourceIds };
    }),
    sources,
  };
}

function parseEdition(value: unknown, path: string, unknown: UnknownKinds): Edition {
  const fields = objectAt(value, path);
  return {
    paperId: text(fields, "paperId", path),
    windowStart: number(fields, "windowStart", path),
    cutoff: number(fields, "cutoff", path),
    frontPage: parseItems(fields.frontPage, `${path}.frontPage`, unknown),
    sections: listAt(fields.sections, `${path}.sections`).map((section, index): EditionSection => {
      const sectionPath = `${path}.sections[${index}]`;
      const sectionFields = objectAt(section, sectionPath);
      return {
        sectionId: text(sectionFields, "sectionId", sectionPath),
        items: parseItems(sectionFields.items, `${sectionPath}.items`, unknown),
      };
    }),
    storyCount: number(fields, "storyCount", path),
    nextDelivery: number(fields, "nextDelivery", path),
  };
}

function dateAt(value: unknown, path: string): string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fail(path, "is not a date");
}

function parseBundle(value: unknown, unknown: UnknownKinds): EditionBundle {
  const fields = objectAt(value, "bundle");
  if (fields.version !== editionBundleVersion) {
    return fail(`bundle.version ${String(fields.version)}`, "is not a version this app reads");
  }
  const date = dateAt(fields.date, "bundle.date");
  const printedOn = fields.printedOn === undefined ? {} : { printedOn: dateAt(fields.printedOn, "bundle.printedOn") };
  const printedAt = fields.printedAt === undefined ? {} : { printedAt: number(fields, "printedAt", "bundle") };
  const paperFields = objectAt(fields.paper, "bundle.paper");
  const paperSections = listAt(paperFields.sections, "bundle.paper.sections").map((section, index) => {
    const sectionPath = `bundle.paper.sections[${index}]`;
    const sectionFields = objectAt(section, sectionPath);
    return { id: text(sectionFields, "id", sectionPath), name: text(sectionFields, "name", sectionPath) };
  });
  const paper: EditionBundle["paper"] = {
    id: text(paperFields, "id", "bundle.paper"),
    name: text(paperFields, "name", "bundle.paper"),
    timezone: text(paperFields, "timezone", "bundle.paper"),
    sections: paperSections,
    rules: parseRules(paperFields.rules, paperSections),
  };
  const sourceFields = objectAt(fields.sources, "bundle.sources");
  const sources: Record<string, string> = {};
  for (const [sourceId, name] of Object.entries(sourceFields)) {
    sources[sourceId] = textAt(name, `bundle.sources.${sourceId}`);
  }
  const edition = parseEdition(fields.edition, "bundle.edition", unknown);

  if (edition.paperId !== paper.id) {
    return fail(`bundle.edition.paperId ${edition.paperId}`, `is not the Paper ${paper.id}`);
  }
  const sectionIds = new Set(paper.sections.map((section) => section.id));
  const located: [EditionItem, string][] = edition.frontPage.map((item, index) => [
    item,
    `bundle.edition.frontPage[${index}]`,
  ]);
  for (const [sectionIndex, section] of edition.sections.entries()) {
    if (!sectionIds.has(section.sectionId)) {
      return fail(
        `bundle.edition.sections[${sectionIndex}].sectionId ${section.sectionId}`,
        "is not a Section of the Paper",
      );
    }
    located.push(
      ...section.items.map((item, index): [EditionItem, string] => [
        item,
        `bundle.edition.sections[${sectionIndex}].items[${index}]`,
      ]),
    );
  }
  for (const [item, itemPath] of located) {
    if (!Object.hasOwn(sources, item.article.sourceId)) {
      return fail(`${itemPath}.article.sourceId ${item.article.sourceId}`, "has no name in bundle.sources");
    }
  }
  if (edition.storyCount !== located.length) {
    return fail(
      `bundle.edition.storyCount ${edition.storyCount}`,
      `is not the ${located.length} stories in the Edition`,
    );
  }
  return {
    version: editionBundleVersion,
    date,
    ...printedOn,
    ...printedAt,
    paper,
    sources,
    edition,
    textsPath: parseTextsPath(fields, "bundle"),
    noWholeStories: namesAt(fields, "noWholeStories", "bundle", noWholeStories),
    withdrawnFacts: namesAt(fields, "withdrawnFacts", "bundle", withdrawnFacts),
  };
}

/** Checks a bundle without throwing: the bundle it describes, or the reason it cannot be used. */
export function parseEditionBundle(json: unknown): ParsedEditionBundle {
  const unknown: UnknownKinds = new Set();
  const parsed = checked(() => parseBundle(json, unknown));
  return parsed.ok ? { ok: true, bundle: parsed.value, unknownReasons: [...unknown] } : parsed;
}
