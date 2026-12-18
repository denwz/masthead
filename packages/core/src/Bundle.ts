import type { Article, Edition, EditionItem, EditionSection, Paper, Reason } from "./Domain.ts";
import { trustTiers } from "./Domain.ts";

export const editionBundleVersion = 1;

/**
 * The JSON an Edition travels in (docs/specs/004-reader-edition.md, item 1): the Edition itself, with its
 * reasons, and what the app needs to print it.
 */
export type EditionBundle = {
  version: typeof editionBundleVersion;
  /** The Edition's date in the Paper's timezone, "YYYY-MM-DD". */
  date: string;
  paper: {
    id: string;
    name: string;
    timezone: string;
    sections: { id: string; name: string }[];
  };
  /** The display name of each source the Edition prints, by source id. */
  sources: Record<string, string>;
  edition: Edition;
};

export type ParsedEditionBundle = { ok: true; bundle: EditionBundle } | { ok: false; reason: string };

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

function itemsOf(edition: Edition): EditionItem[] {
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
): EditionBundle {
  const sources: Record<string, string> = {};
  for (const { article } of itemsOf(edition)) {
    const name = sourceNames[article.sourceId];
    if (name === undefined) {
      throw new Error(`No display name for source ${article.sourceId}.`);
    }
    sources[article.sourceId] = name;
  }
  return {
    version: editionBundleVersion,
    date: editionDate(edition.cutoff, paper.timezone),
    paper: {
      id: paper.id,
      name: paper.name,
      timezone: paper.timezone,
      sections: paper.sections.map((section) => ({ id: section.id, name: section.name })),
    },
    sources,
    edition,
  };
}

/** Thrown inside the parser only, and turned into a reason before it returns. */
class Unusable extends Error {}

type Fields = Record<string, unknown>;

function fail(subject: string, problem: string): never {
  throw new Unusable(`${subject} ${problem}`);
}

function objectAt(value: unknown, path: string): Fields {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return fail(path, "is not an object");
  }
  return value as Fields;
}

function listAt(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) {
    return fail(path, "is not a list");
  }
  return value;
}

function textAt(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    return fail(path, "is not text");
  }
  return value;
}

function numberAt(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fail(path, "is not a number");
  }
  return value;
}

function text(fields: Fields, key: string, path: string): string {
  return textAt(fields[key], `${path}.${key}`);
}

function number(fields: Fields, key: string, path: string): number {
  return numberAt(fields[key], `${path}.${key}`);
}

function nullableText(fields: Fields, key: string, path: string): string | null {
  return fields[key] === null ? null : text(fields, key, path);
}

function nullableNumber(fields: Fields, key: string, path: string): number | null {
  return fields[key] === null ? null : number(fields, key, path);
}

function flag(fields: Fields, key: string, path: string): boolean {
  const value = fields[key];
  if (typeof value !== "boolean") {
    return fail(`${path}.${key}`, "is not true or false");
  }
  return value;
}

function parseReason(value: unknown, path: string): Reason {
  const fields = objectAt(value, path);
  const kind = fields.kind;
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
    case "trust": {
      const sourceId = text(fields, "sourceId", path);
      const tier = trustTiers.find((candidate) => candidate === fields.tier);
      if (tier === undefined) {
        return fail(`${path}.tier ${String(fields.tier)}`, "is not a trust tier");
      }
      return { kind, sourceId, tier };
    }
    case "coverage":
      return { kind, sources: number(fields, "sources", path) };
    case "recency":
      return { kind, newestPublishedAt: number(fields, "newestPublishedAt", path) };
    case "source_cap":
      return { kind, sourceId: text(fields, "sourceId", path) };
    case "front_page":
      return { kind, rank: number(fields, "rank", path) };
    default:
      return fail(`${path}.kind ${String(kind)}`, "is not a reason this app reads");
  }
}

function parseArticle(value: unknown, path: string): Article {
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

function parseItem(value: unknown, path: string): EditionItem {
  const fields = objectAt(value, path);
  return {
    storyKey: text(fields, "storyKey", path),
    article: parseArticle(fields.article, `${path}.article`),
    score: number(fields, "score", path),
    reasons: listAt(fields.reasons, `${path}.reasons`).map((reason, index) =>
      parseReason(reason, `${path}.reasons[${index}]`),
    ),
  };
}

function parseItems(value: unknown, path: string): EditionItem[] {
  return listAt(value, path).map((item, index) => parseItem(item, `${path}[${index}]`));
}

function parseEdition(value: unknown, path: string): Edition {
  const fields = objectAt(value, path);
  return {
    paperId: text(fields, "paperId", path),
    windowStart: number(fields, "windowStart", path),
    cutoff: number(fields, "cutoff", path),
    frontPage: parseItems(fields.frontPage, `${path}.frontPage`),
    sections: listAt(fields.sections, `${path}.sections`).map((section, index): EditionSection => {
      const sectionPath = `${path}.sections[${index}]`;
      const sectionFields = objectAt(section, sectionPath);
      return {
        sectionId: text(sectionFields, "sectionId", sectionPath),
        items: parseItems(sectionFields.items, `${sectionPath}.items`),
      };
    }),
    storyCount: number(fields, "storyCount", path),
    nextDelivery: number(fields, "nextDelivery", path),
  };
}

function parseBundle(value: unknown): EditionBundle {
  const fields = objectAt(value, "bundle");
  if (fields.version !== editionBundleVersion) {
    return fail(`bundle.version ${String(fields.version)}`, "is not a version this app reads");
  }
  const date = fields.date;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return fail("bundle.date", "is not a date");
  }
  const paperFields = objectAt(fields.paper, "bundle.paper");
  const paper: EditionBundle["paper"] = {
    id: text(paperFields, "id", "bundle.paper"),
    name: text(paperFields, "name", "bundle.paper"),
    timezone: text(paperFields, "timezone", "bundle.paper"),
    sections: listAt(paperFields.sections, "bundle.paper.sections").map((section, index) => {
      const sectionPath = `bundle.paper.sections[${index}]`;
      const sectionFields = objectAt(section, sectionPath);
      return { id: text(sectionFields, "id", sectionPath), name: text(sectionFields, "name", sectionPath) };
    }),
  };
  const sourceFields = objectAt(fields.sources, "bundle.sources");
  const sources: Record<string, string> = {};
  for (const [sourceId, name] of Object.entries(sourceFields)) {
    sources[sourceId] = textAt(name, `bundle.sources.${sourceId}`);
  }
  const edition = parseEdition(fields.edition, "bundle.edition");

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
  return { version: editionBundleVersion, date, paper, sources, edition };
}

/** Checks a bundle without throwing: the bundle it describes, or the reason it cannot be used. */
export function parseEditionBundle(json: unknown): ParsedEditionBundle {
  try {
    return { ok: true, bundle: parseBundle(json) };
  } catch (error) {
    if (error instanceof Unusable) {
      return { ok: false, reason: error.message };
    }
    throw error;
  }
}
