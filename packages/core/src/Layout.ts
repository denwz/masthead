import type { EditionBundle } from "./Bundle.ts";
import { readsFromRight } from "./Direction.ts";
import type { Article, EditionItem } from "./Domain.ts";
import { isUsableStandfirst } from "./Text.ts";

/** How a story is printed, from what it has: an image, a usable standfirst, or neither. */
export type StoryTemplate = "picture" | "text" | "brief";

/** A story as the screen prints it. Its standfirst is set only when it is worth printing, and there is room. */
export type PrintedStory = {
  key: string;
  template: StoryTemplate;
  headline: string;
  standfirst: string | null;
  /** The most lines its standfirst takes; null prints it whole. */
  summaryLines: number | null;
  /** Its Section's name, on the Front Page only. */
  section: string | null;
  source: string;
  imageUrl: string | null;
  url: string;
  reading: Reading;
};

/** How a story's own words are read (docs/specs/017-add-your-own-sources.md, item 5). */
export type Reading = {
  /** The language of a source the reader added, for VoiceOver's voice; null for ours, which are in English. */
  language: string | null;
  fromRight: boolean;
};

export type IndexedSection = {
  sectionId: string;
  name: string;
  page: number;
  storyCount: number;
};

/** Dates are the bundle's "YYYY-MM-DD" and times epoch milliseconds: the app writes the words. */
export type LayoutRow =
  | { kind: "masthead"; key: "masthead"; paperName: string; date: string; timezone: string; pageCount: number | null }
  | { kind: "lead"; key: string; story: PrintedStory }
  | { kind: "storyRow"; key: string; stories: PrintedStory[] }
  | { kind: "sectionIndex"; key: "index"; sections: IndexedSection[] }
  | { kind: "sectionHead"; key: string; sectionId: string; name: string; page: number; pageCount: number }
  | { kind: "sectionLead"; key: string; story: PrintedStory }
  /** One of a Section's later stories, with its small picture beside the text or, at large text, above it. */
  | { kind: "story"; key: string; story: PrintedStory; beside: boolean }
  /** A Section's last stories as headlines, by column. */
  | { kind: "briefs"; key: string; columns: PrintedStory[][] }
  /** The names of the Sections that got no story today, on their own page or on the Front Page. */
  | { kind: "nothingToday"; key: "nothing"; sections: string[] }
  | { kind: "quietEdition"; key: "quiet" }
  | {
      kind: "end";
      key: "end";
      paperName: string;
      date: string;
      timezone: string;
      nextDelivery: number;
      storyCount: number;
      sourceCount: number;
      pageCount: number;
    };

export type LayoutOptions = {
  /** Secondary stories side by side on the Front Page, and a Section's briefs. */
  columns: 1 | 2;
  /** How wide one of those columns is, in points. */
  columnWidth: number;
  /** The reader's text size, as a multiple of the default. */
  fontScale: number;
  /** From this text size every row holds one story (packages/ui `singleColumnFontScale`). */
  singleColumnFontScale: number;
};

/**
 * What a story takes up in a column, in points at the default text size: near enough to the paper's type
 * (packages/ui, TypeRoles) to tell which of two neighbours ends first. A character's width includes what a line
 * loses at its end.
 */
const type = {
  headline: { characterWidth: 10.4, lineHeight: 25 },
  summary: { characterWidth: 7.4, lineHeight: 21 },
  pictureProportion: 3 / 2,
};
/**
 * The lines of summary a story in a row of two asks for: under a picture, and without one. A neighbour that is
 * taller by itself gives it more.
 */
const pairSummaryLines = { underPicture: 3, withoutPicture: 6 };
/** One line of summary says too little to print. */
const fewestSummaryLines = 2;
/** Two stories don't share a row when one would end this many lines of summary above the other. */
const largestHoleLines = 3;
/** Lines of summary in a Section, after its main story. */
const sectionSummaryLines = 3;
/** A Section this long ends in brief: its last stories are headlines, after the first four, and four at most. */
const inBrief = { fromStories: 6, afterStories: 4, atMost: 4 };

function templateOf(item: EditionItem): StoryTemplate {
  if (item.article.imageUrl !== null) {
    return "picture";
  }
  return isUsableStandfirst(item.article) ? "text" : "brief";
}

export function readingOf({ paper }: EditionBundle, { sourceId, title }: Pick<Article, "sourceId" | "title">): Reading {
  const source = paper.rules?.sources.find((candidate) => candidate.sourceId === sourceId);
  return { language: source?.feed?.language ?? null, fromRight: readsFromRight(title) };
}

function printed(item: EditionItem, bundle: EditionBundle): PrintedStory {
  const { article } = item;
  return {
    key: item.storyKey,
    template: templateOf(item),
    headline: article.title,
    standfirst: isUsableStandfirst(article) ? article.standfirst : null,
    summaryLines: null,
    section: null,
    source: bundle.sources[article.sourceId] as string,
    imageUrl: article.imageUrl,
    url: article.canonicalUrl,
    reading: readingOf(bundle, article),
  };
}

function sectionOf(item: EditionItem): string | null {
  for (const reason of item.reasons) {
    if (reason.kind === "section") {
      return reason.sectionId;
    }
  }
  return null;
}

/** A story in a column: its height before any summary, and how much summary it has, both in lines of summary. */
function measured(story: PrintedStory, options: LayoutOptions): { height: number; summary: number } {
  const lines = (text: string, characterWidth: number): number =>
    Math.ceil((text.length * characterWidth * options.fontScale) / options.columnWidth);
  const { headline, summary, pictureProportion } = type;
  const picture = story.imageUrl === null ? 0 : options.columnWidth / pictureProportion / options.fontScale;
  return {
    height: (picture + lines(story.headline, headline.characterWidth) * headline.lineHeight) / summary.lineHeight,
    summary: story.standfirst === null ? 0 : lines(story.standfirst, summary.characterWidth),
  };
}

/**
 * Two stories side by side, each with as much summary as makes them end together, so a story without a picture
 * prints more of its summary beside one with a picture (spec 016, item 4). Null when a hole would be left.
 */
function sideBySide(pair: [PrintedStory, PrintedStory], options: LayoutOptions): PrintedStory[] | null {
  const sides = pair.map((story) => ({ story, ...measured(story, options) }));
  const ends = sides.map(({ story, height, summary }) => {
    const most = story.imageUrl === null ? pairSummaryLines.withoutPicture : pairSummaryLines.underPicture;
    return height + Math.min(summary, most);
  });
  const end = Math.max(...sides.map(({ height }) => height), Math.min(...ends));
  const filled = sides.map(({ story, height, summary }) => {
    const room = Math.min(Math.round(end - height), summary);
    const summaryLines = room < fewestSummaryLines ? 0 : room;
    return { story, summaryLines, hole: end - height - summaryLines };
  });
  if (filled.some(({ hole }) => hole >= largestHoleLines)) {
    return null;
  }
  return filled.map(({ story, summaryLines }) =>
    summaryLines === 0 ? { ...story, standfirst: null } : { ...story, summaryLines },
  );
}

/** The Front Page's stories after its lead, in their order: two to a row unless that leaves a hole. */
function secondaryRows(stories: PrintedStory[], perRow: number, options: LayoutOptions): LayoutRow[] {
  const rows: LayoutRow[] = [];
  for (let index = 0; index < stories.length;) {
    const [left, right] = stories.slice(index, index + perRow) as [PrintedStory, PrintedStory?];
    const row = (right === undefined ? null : sideBySide([left, right], options)) ?? [left];
    rows.push({ kind: "storyRow", key: `front:${index}`, stories: row });
    index += row.length;
  }
  return rows;
}

/** A Section's stories in rank order: the main one, the next ones, and the last ones in brief (spec 016, item 3). */
function sectionRows(sectionId: string, stories: PrintedStory[], perRow: number, largeText: boolean): LayoutRow[] {
  const briefCount =
    stories.length < inBrief.fromStories ? 0 : Math.min(stories.length - inBrief.afterStories, inBrief.atMost);
  const [main, ...later] = stories.slice(0, stories.length - briefCount) as [PrintedStory, ...PrintedStory[]];
  const rows: LayoutRow[] = [{ kind: "sectionLead", key: `story:${main.key}`, story: main }];
  for (const story of later) {
    rows.push({
      kind: "story",
      key: `story:${story.key}`,
      story: { ...story, summaryLines: largeText ? null : sectionSummaryLines },
      beside: !largeText,
    });
  }
  if (briefCount > 0) {
    const briefs = stories.slice(-briefCount);
    const perColumn = Math.ceil(briefCount / perRow);
    const columns = Array.from({ length: perRow }, (_, column) =>
      briefs.slice(column * perColumn, (column + 1) * perColumn),
    );
    rows.push({ kind: "briefs", key: `briefs:${sectionId}`, columns });
  }
  return rows;
}

/**
 * Turns an Edition into the rows the screen draws, from the masthead to the end. The same bundle and
 * options always give the same rows, so a printed Edition never reshuffles.
 */
export function layoutEdition(bundle: EditionBundle, options: LayoutOptions): LayoutRow[] {
  const { edition, paper } = bundle;
  const itemsBySection = new Map(edition.sections.map((section) => [section.sectionId, section.items]));
  const paged = paper.sections
    .map((section) => ({ ...section, items: itemsBySection.get(section.id) ?? [] }))
    .filter(({ items }) => items.length > 0);
  const pageCount = paged.length + 1;
  const allItems = [...edition.frontPage, ...edition.sections.flatMap((section) => section.items)];
  const masthead: LayoutRow = {
    kind: "masthead",
    key: "masthead",
    paperName: paper.name,
    date: bundle.date,
    timezone: paper.timezone,
    pageCount: pageCount === 1 ? null : pageCount,
  };
  const end: LayoutRow = {
    kind: "end",
    key: "end",
    paperName: paper.name,
    date: bundle.date,
    timezone: paper.timezone,
    nextDelivery: edition.nextDelivery,
    storyCount: edition.storyCount,
    sourceCount: new Set(allItems.map((item) => item.article.sourceId)).size,
    pageCount,
  };
  if (edition.storyCount === 0) {
    return [masthead, { kind: "quietEdition", key: "quiet" }, end];
  }

  const largeText = options.fontScale >= options.singleColumnFontScale;
  const perRow = largeText ? 1 : options.columns;
  const names = new Map(paper.sections.map((section) => [section.id, section.name]));
  const frontPageSections = edition.frontPage.map(sectionOf);
  const [lead, ...secondaries] = edition.frontPage.map((item, position) => ({
    ...printed(item, bundle),
    section: names.get(frontPageSections[position] ?? "") ?? null,
  }));

  const rows: LayoutRow[] = [masthead];
  if (lead !== undefined) {
    rows.push({ kind: "lead", key: `lead:${lead.key}`, story: lead });
  }
  rows.push(...secondaryRows(secondaries, perRow, options));

  const sections = paged.map(({ id, name, items }, position) => ({ sectionId: id, name, page: position + 2, items }));
  if (sections.length > 0) {
    rows.push({
      kind: "sectionIndex",
      key: "index",
      sections: sections.map(({ items, ...section }) => ({ ...section, storyCount: items.length })),
    });
  }
  for (const { items, ...section } of sections) {
    const stories = items.map((item) => printed(item, bundle));
    rows.push({ kind: "sectionHead", key: `head:${section.sectionId}`, ...section, pageCount });
    rows.push(...sectionRows(section.sectionId, stories, perRow, largeText));
  }

  const gotNothing = paper.sections.filter(
    ({ id }) => !paged.some((section) => section.id === id) && !frontPageSections.includes(id),
  );
  if (gotNothing.length > 0) {
    rows.push({ kind: "nothingToday", key: "nothing", sections: gotNothing.map((section) => section.name) });
  }
  rows.push(end);
  return rows;
}
