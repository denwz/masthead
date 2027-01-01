import {
  type Paper,
  type PaperSource,
  type ReaderFeed,
  type Rule,
  type Section,
  type TrustTier,
  trustTiers,
} from "./Domain.ts";
import { checked, type Fields, fail, listAt, nullableText, number, objectAt, text, textAt } from "./Parse.ts";
import { feedSourceId, mostReaderFeeds } from "./ReaderFeeds.ts";
import { type StarterPaper, starterPapers, starterSources } from "./StarterPapers.ts";

/** The id of the reader's own Paper: there is one, kept on the phone (spec 009, items 1 and 3). */
export const ownPaperId = "yours";
export const ownPaperVersion = 1;
/** The most stories a Section holds; the fewest is 1. */
export const maxSectionBudget = 10;
const newSectionBudget = 5;

/** The reader's Paper as the phone keeps it, with the Starter Paper it was copied from. */
export type OwnPaper = { from: string; paper: Paper };

export type ParsedOwnPaper = { ok: true; own: OwnPaper } | { ok: false; reason: string };

/** One change the editor makes. Each is refused, by throwing, when it does not fit the Paper. */
export type PaperEdit =
  | { kind: "renamePaper"; name: string }
  | { kind: "addSection"; name: string }
  | { kind: "renameSection"; sectionId: string; name: string }
  | { kind: "removeSection"; sectionId: string }
  | { kind: "moveSection"; sectionId: string; by: -1 | 1 }
  | { kind: "setBudget"; sectionId: string; budget: number }
  | { kind: "addSource"; sectionId: string; sourceId: string }
  /** A feed the reader found by its address (spec 017). */
  | { kind: "addFeed"; sectionId: string; feed: ReaderFeed }
  /** Sites for one country, into the Section of that name or a new one (docs/specs/022-news-from-your-country.md, item 3). */
  | { kind: "addSites"; section: string; feeds: readonly ReaderFeed[] }
  /** Feeds get their own language wrong, so the reader can correct it (spec 017, item 5). */
  | { kind: "setLanguage"; sourceId: string; language: string | null }
  | { kind: "removeSource"; sourceId: string }
  | { kind: "setTrust"; sourceId: string; trust: TrustTier }
  | { kind: "addSectionWord"; sectionId: string; word: string }
  | { kind: "removeSectionWord"; sectionId: string; word: string }
  | { kind: "leaveOutWord"; word: string }
  | { kind: "leaveOutSource"; sourceId: string }
  | { kind: "bringBack"; rule: Rule };

/** The reader's Paper, copied from the Starter Paper they read: its Sections, budgets, sources and trust. */
export function ownPaperFrom(starter: StarterPaper): Paper {
  return {
    id: ownPaperId,
    name: `${starter.name}, yours`,
    sections: starter.sections.map(({ id, name, budget }) => ({ id, name, budget })),
    sources: starterSources(starter),
    rules: [],
    deliveryTime: starter.deliveryTime,
    timezone: starter.timezone,
  };
}

/** The names of the Starter Papers that print a source: the line the source list gives each source. */
export function starterPapersPrinting(sourceId: string): string[] {
  return starterPapers
    .filter((starter) => starter.sections.some((section) => section.sourceIds.includes(sourceId)))
    .map((starter) => starter.name);
}

function named(value: string, what: "name" | "word"): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`A ${what} cannot be blank.`);
  }
  return trimmed;
}

function sectionIn(paper: Paper, sectionId: string): Section {
  const section = paper.sections.find((candidate) => candidate.id === sectionId);
  if (section === undefined) {
    throw new Error(`No Section ${sectionId} in the paper.`);
  }
  return section;
}

function sourceIn(paper: Paper, sourceId: string): PaperSource {
  const source = paper.sources.find((candidate) => candidate.sourceId === sourceId);
  if (source === undefined) {
    throw new Error(`No source ${sourceId} in the paper.`);
  }
  return source;
}

function sameWord(a: string, b: string): boolean {
  return a.toLocaleLowerCase("en-GB") === b.toLocaleLowerCase("en-GB");
}

function sameRule(a: Rule, b: Rule): boolean {
  switch (a.kind) {
    case "exclude_keyword":
      return b.kind === a.kind && sameWord(a.keyword, b.keyword);
    case "mute_source":
      return b.kind === a.kind && a.sourceId === b.sourceId;
    case "section_keyword":
      return b.kind === a.kind && a.sectionId === b.sectionId && sameWord(a.keyword, b.keyword);
  }
}

function withRule(paper: Paper, rule: Rule): Paper {
  if (paper.rules.some((existing) => sameRule(existing, rule))) {
    throw new Error("That rule is already there.");
  }
  return { ...paper, rules: [...paper.rules, rule] };
}

function withoutRule(paper: Paper, rule: Rule): Paper {
  return { ...paper, rules: paper.rules.filter((existing) => !sameRule(existing, rule)) };
}

function newSectionId(paper: Paper, name: string): string {
  const slug =
    name
      .toLocaleLowerCase("en-GB")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "section";
  let id = slug;
  for (let suffix = 2; paper.sections.some((section) => section.id === id); suffix += 1) {
    id = `${slug}-${suffix}`;
  }
  return id;
}

function updateSection(paper: Paper, sectionId: string, change: (section: Section) => Section): Paper {
  sectionIn(paper, sectionId);
  return {
    ...paper,
    sections: paper.sections.map((section) => (section.id === sectionId ? change(section) : section)),
  };
}

function updateSource(paper: Paper, sourceId: string, change: (source: PaperSource) => PaperSource): Paper {
  sourceIn(paper, sourceId);
  return {
    ...paper,
    sources: paper.sources.map((source) => (source.sourceId === sourceId ? change(source) : source)),
  };
}

function withSource(paper: Paper, source: PaperSource & { sectionId: string }): Paper {
  sectionIn(paper, source.sectionId);
  if (paper.sources.some((existing) => existing.sourceId === source.sourceId)) {
    throw new Error(`${source.sourceId} is already in the paper.`);
  }
  return { ...paper, sources: [...paper.sources, source] };
}

/** The Paper after one edit, as a new value: the Paper given is never changed. */
export function editPaper(paper: Paper, edit: PaperEdit): Paper {
  switch (edit.kind) {
    case "renamePaper":
      return { ...paper, name: named(edit.name, "name") };
    case "addSection": {
      const name = named(edit.name, "name");
      const section = { id: newSectionId(paper, name), name, budget: newSectionBudget };
      return { ...paper, sections: [...paper.sections, section] };
    }
    case "renameSection": {
      const name = named(edit.name, "name");
      return updateSection(paper, edit.sectionId, (section) => ({ ...section, name }));
    }
    case "removeSection": {
      sectionIn(paper, edit.sectionId);
      return {
        ...paper,
        sections: paper.sections.filter((section) => section.id !== edit.sectionId),
        sources: paper.sources.filter((source) => source.sectionId !== edit.sectionId),
        rules: paper.rules.filter((rule) => rule.kind !== "section_keyword" || rule.sectionId !== edit.sectionId),
      };
    }
    case "moveSection": {
      const from = paper.sections.indexOf(sectionIn(paper, edit.sectionId));
      const to = from + edit.by;
      if (to < 0 || to >= paper.sections.length) {
        return paper;
      }
      const sections = [...paper.sections];
      [sections[from], sections[to]] = [sections[to] as Section, sections[from] as Section];
      return { ...paper, sections };
    }
    case "setBudget": {
      if (!Number.isInteger(edit.budget) || edit.budget < 1 || edit.budget > maxSectionBudget) {
        throw new Error(`A Section holds from 1 to ${maxSectionBudget} stories.`);
      }
      return updateSection(paper, edit.sectionId, (section) => ({ ...section, budget: edit.budget }));
    }
    case "addSource":
      return withSource(paper, { sourceId: edit.sourceId, trust: "normal", sectionId: edit.sectionId });
    case "addSites": {
      const name = named(edit.section, "name");
      const withSection = paper.sections.some((section) => section.name === name)
        ? paper
        : editPaper(paper, { kind: "addSection", name });
      const { id: sectionId } = withSection.sections.find((section) => section.name === name) as Section;
      return edit.feeds.reduce((next, feed) => editPaper(next, { kind: "addFeed", sectionId, feed }), withSection);
    }
    case "addFeed": {
      if (paper.sources.filter((source) => source.feed !== undefined).length >= mostReaderFeeds) {
        throw new Error(`A paper holds at most ${mostReaderFeeds} sources of the reader's own.`);
      }
      const feed = { ...edit.feed, name: named(edit.feed.name, "name") };
      return withSource(paper, { sourceId: feedSourceId(feed.url), trust: "normal", sectionId: edit.sectionId, feed });
    }
    case "setLanguage":
      return updateSource(paper, edit.sourceId, (source) => {
        if (source.feed === undefined) {
          throw new Error(`${edit.sourceId} is not a source the reader added.`);
        }
        return { ...source, feed: { ...source.feed, language: edit.language } };
      });
    case "removeSource": {
      sourceIn(paper, edit.sourceId);
      const without = withoutRule(paper, { kind: "mute_source", sourceId: edit.sourceId });
      return { ...without, sources: paper.sources.filter((source) => source.sourceId !== edit.sourceId) };
    }
    case "setTrust":
      return updateSource(paper, edit.sourceId, (source) => ({ ...source, trust: edit.trust }));
    case "addSectionWord":
      sectionIn(paper, edit.sectionId);
      return withRule(paper, { kind: "section_keyword", sectionId: edit.sectionId, keyword: named(edit.word, "word") });
    case "removeSectionWord":
      return withoutRule(paper, { kind: "section_keyword", sectionId: edit.sectionId, keyword: edit.word });
    case "leaveOutWord":
      return withRule(paper, { kind: "exclude_keyword", keyword: named(edit.word, "word") });
    case "leaveOutSource":
      sourceIn(paper, edit.sourceId);
      return withRule(paper, { kind: "mute_source", sourceId: edit.sourceId });
    case "bringBack":
      return withoutRule(paper, edit.rule);
  }
}

function parseSection(value: unknown, path: string): Section {
  const fields = objectAt(value, path);
  const budget = number(fields, "budget", path);
  if (!Number.isInteger(budget) || budget < 1 || budget > maxSectionBudget) {
    fail(`${path}.budget`, `is not from 1 to ${maxSectionBudget}`);
  }
  return { id: text(fields, "id", path), name: text(fields, "name", path), budget };
}

function knownSection(sectionIds: ReadonlySet<string>, sectionId: string, path: string): string {
  if (!sectionIds.has(sectionId)) {
    fail(path, `has no Section ${sectionId}`);
  }
  return sectionId;
}

function parseFeed(value: unknown, path: string): ReaderFeed {
  const fields = objectAt(value, path);
  const feed: ReaderFeed = {
    url: text(fields, "url", path),
    name: text(fields, "name", path),
    language: nullableText(fields, "language", path),
  };
  return {
    ...feed,
    ...(fields.suggested === true ? { suggested: true } : {}),
    ...(fields.publisher === undefined ? {} : { publisher: text(fields, "publisher", path) }),
  };
}

function parseSource(value: unknown, path: string, sectionIds: ReadonlySet<string>): PaperSource {
  const fields = objectAt(value, path);
  const trust = fields.trust;
  if (!trustTiers.some((tier) => tier === trust)) {
    fail(`${path}.trust`, "is not a trust tier");
  }
  const sectionId =
    fields.sectionId === null ? null : knownSection(sectionIds, text(fields, "sectionId", path), `${path}.sectionId`);
  const source: PaperSource = { sourceId: text(fields, "sourceId", path), trust: trust as TrustTier, sectionId };
  return fields.feed === undefined ? source : { ...source, feed: parseFeed(fields.feed, `${path}.feed`) };
}

function parseRule(value: unknown, path: string, sectionIds: ReadonlySet<string>): Rule {
  const fields: Fields = objectAt(value, path);
  switch (fields.kind) {
    case "exclude_keyword":
      return { kind: "exclude_keyword", keyword: text(fields, "keyword", path) };
    case "mute_source":
      return { kind: "mute_source", sourceId: text(fields, "sourceId", path) };
    case "section_keyword":
      return {
        kind: "section_keyword",
        sectionId: knownSection(sectionIds, text(fields, "sectionId", path), `${path}.sectionId`),
        keyword: text(fields, "keyword", path),
      };
    default:
      return fail(`${path}.kind`, "is not a rule");
  }
}

function once<T>(items: T[], key: (item: T) => string, path: string): T[] {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    if (seen.has(key(item))) {
      fail(`${path}[${index}]`, `${key(item)} is in the paper twice`);
    }
    seen.add(key(item));
  });
  return items;
}

function parsePaper(value: unknown, path: string): Paper {
  const fields = objectAt(value, path);
  if (fields.id !== ownPaperId) {
    fail(`${path}.id`, `is not ${ownPaperId}`);
  }
  const sections = once(
    listAt(fields.sections, `${path}.sections`).map((entry, index) =>
      parseSection(entry, `${path}.sections[${index}]`),
    ),
    (section) => section.id,
    `${path}.sections`,
  );
  const sectionIds = new Set(sections.map((section) => section.id));
  const sources = once(
    listAt(fields.sources, `${path}.sources`).map((entry, index) =>
      parseSource(entry, `${path}.sources[${index}]`, sectionIds),
    ),
    (source) => source.sourceId,
    `${path}.sources`,
  );
  const rules = listAt(fields.rules, `${path}.rules`).map((entry, index) =>
    parseRule(entry, `${path}.rules[${index}]`, sectionIds),
  );
  return {
    id: ownPaperId,
    name: text(fields, "name", path),
    sections,
    sources,
    rules,
    deliveryTime: text(fields, "deliveryTime", path),
    timezone: text(fields, "timezone", path),
  };
}

/** Reads the reader's Paper as the phone stored it; anything that does not fit is refused with the reason. */
export function parseOwnPaper(json: unknown): ParsedOwnPaper {
  const result = checked(() => {
    const path = "ownPaper";
    const fields = objectAt(json, path);
    if (fields.version !== ownPaperVersion) {
      fail(`${path}.version`, `is not ${ownPaperVersion}`);
    }
    return { from: textAt(fields.from, `${path}.from`), paper: parsePaper(fields.paper, `${path}.paper`) };
  });
  return result.ok ? { ok: true, own: result.value } : result;
}
