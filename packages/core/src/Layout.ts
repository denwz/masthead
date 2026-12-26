import { dayOfYear, type MoonDay, moonOn, type YearDay } from "./Almanac.ts";
import type { EditionBundle } from "./Bundle.ts";
import {
  type ColumnSpace,
  columnsThatFit,
  headlineScale,
  type HeadlineSize,
  inColumns,
  type StoryBlock,
} from "./Columns.ts";
import { readsFromRight } from "./Direction.ts";
import type { Article, EditionItem } from "./Domain.ts";
import { isUsableStandfirst } from "./Text.ts";
import { rememberingMeasure } from "./TextFit.ts";

/** How a story is printed, from what it has: an image, a usable standfirst, or neither. */
export type StoryTemplate = "picture" | "text" | "brief";

/** A story as the screen prints it. Its standfirst is set only when it is worth printing, and there is room. */
export type PrintedStory = {
  key: string;
  template: StoryTemplate;
  headline: string;
  /** The share of its size a headline is set at: under 1 only when a very long word would not fit whole. */
  headlineScale: number;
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
  /** Says what the paper holds, right under the masthead. */
  | {
      kind: "opening";
      key: "opening";
      cutoff: number;
      timezone: string;
      storyCount: number;
      minutes: number;
    }
  | { kind: "lead"; key: string; story: PrintedStory }
  /** Stories side by side, below the main one of the Front Page or of a Section. */
  | ({ kind: "columns"; key: string } & StoryBlock)
  /** The moon and the day of the year, at the foot of the Front Page. */
  | { kind: "dailyCorner"; key: "corner"; moon: MoonDay; yearDay: YearDay }
  | { kind: "sectionIndex"; key: "index"; sections: IndexedSection[] }
  | { kind: "sectionHead"; key: string; sectionId: string; name: string; page: number; pageCount: number }
  | { kind: "sectionLead"; key: string; story: PrintedStory }
  /**
   * A later story in a single column, or one the columns had no room for, with its small picture beside the text or,
   * at large text, above it.
   */
  | { kind: "story"; key: string; story: PrintedStory; beside: boolean; afterColumns: boolean }
  /** In one column, a long Section's last stories as headlines. */
  | { kind: "briefs"; key: string; stories: PrintedStory[] }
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
  /** The paper's width between its margins, in points. The number of columns follows from it and the text size. */
  width: number;
  columnGap: number;
  /** The reader's text size, as a multiple of the default. */
  fontScale: number;
  /** In one column: the room a small picture takes beside a story, and the text size from which it stands above it. */
  smallPicture: { width: number; aboveFrom: number };
  /** A story across the page in one column is set like one across several. */
  measures: ColumnSpace["measures"] & { lead: HeadlineSize; sectionLead: HeadlineSize; brief: HeadlineSize };
};

type PageOptions = LayoutOptions & Pick<ColumnSpace, "measureText">;

/** Lines of summary in one column, after the main story. */
const laterSummaryLines = 3;
/** A Section this long ends in brief: its last stories are headlines, after the first four, and four at most. */
const inBrief = { fromStories: 6, afterStories: 4, atMost: 4 };

/** An unhurried reader, and about what a line of summary holds. */
const reading = { wordsPerMinute: 200, wordsPerLine: 6 };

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
    headlineScale: 1,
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

/** A headline that goes across the page, set smaller only when it has a word wider than the page. */
function acrossPage(story: PrintedStory, headline: HeadlineSize, options: PageOptions): PrintedStory {
  const { width, fontScale, measureText } = options;
  return { ...story, headlineScale: headlineScale(measureText(story.headline), headline, fontScale, width) };
}

/** Later stories in one column, each with its small picture beside the text, or above it when that needs the width. */
function oneByOne(stories: PrintedStory[], options: PageOptions, afterColumns = false): LayoutRow[] {
  const { width, fontScale, smallPicture, measures, measureText } = options;
  const { headline } = measures.across;
  const largeText = fontScale >= smallPicture.aboveFrom;
  return stories.map((story) => ({
    kind: "story",
    key: `story:${story.key}`,
    story: { ...acrossPage(story, headline, options), summaryLines: largeText ? null : laterSummaryLines },
    afterColumns,
    beside:
      !largeText && headlineScale(measureText(story.headline), headline, fontScale, width - smallPicture.width) === 1,
  }));
}

/**
 * Later stories in columns. One that gets a row of its own is printed large only as the first of them: further down it
 * keeps its small picture, so that it doesn't outshine the better stories above it.
 */
function columnRows(key: string, stories: PrintedStory[], space: ColumnSpace, options: PageOptions): LayoutRow[] {
  return inColumns(stories, space).flatMap((block, index): LayoutRow[] =>
    index > 0 && block.across !== null && block.columns.length === 0
      ? oneByOne([block.across.story], options, true)
      : [{ kind: "columns", key: `${key}:${index}`, ...block }],
  );
}

/** A Section's stories in rank order: the main one, then the others in columns or, in one column, a list. */
function sectionRows(
  sectionId: string,
  stories: PrintedStory[],
  space: ColumnSpace,
  options: PageOptions,
): LayoutRow[] {
  const [main, ...later] = stories as [PrintedStory, ...PrintedStory[]];
  const lead: LayoutRow = {
    kind: "sectionLead",
    key: `story:${main.key}`,
    story: acrossPage(main, options.measures.sectionLead, options),
  };
  if (space.columns > 1) {
    return [lead, ...columnRows(`columns:${sectionId}`, later, space, options)];
  }
  const briefCount =
    stories.length < inBrief.fromStories ? 0 : Math.min(stories.length - inBrief.afterStories, inBrief.atMost);
  const rows = [lead, ...oneByOne(later.slice(0, later.length - briefCount), options)];
  if (briefCount > 0) {
    rows.push({
      kind: "briefs",
      key: `briefs:${sectionId}`,
      stories: later
        .slice(-briefCount)
        .map((story) => ({ ...acrossPage(story, options.measures.brief, options), standfirst: null })),
    });
  }
  return rows;
}

/** Every story a row prints, in the order it is read. */
export function storiesIn(row: LayoutRow): PrintedStory[] {
  switch (row.kind) {
    case "lead":
    case "sectionLead":
    case "story":
      return [row.story];
    case "columns":
      return [...(row.across === null ? [] : [row.across.story]), ...row.columns.flat()];
    case "briefs":
      return row.stories;
    default:
      return [];
  }
}

function wordCount(text: string): number {
  return text.split(/\s+/).length;
}

/** How long it takes to read every headline and summary the paper prints, in whole minutes. */
function minutesToLookThrough(stories: PrintedStory[]): number {
  const words = stories.reduce((sum, { headline, standfirst, summaryLines }) => {
    const summary = standfirst === null ? 0 : wordCount(standfirst);
    return sum + wordCount(headline) + Math.min(summary, (summaryLines ?? Infinity) * reading.wordsPerLine);
  }, 0);
  return Math.max(1, Math.round(words / reading.wordsPerMinute));
}

/**
 * Turns an Edition into the rows the screen draws, from the masthead to the end. The same bundle and
 * options always give the same rows, so a printed Edition never reshuffles.
 */
export function layoutEdition(bundle: EditionBundle, layout: LayoutOptions): LayoutRow[] {
  const options: PageOptions = { ...layout, measureText: rememberingMeasure() };
  const { edition, paper } = bundle;
  const itemsBySection = new Map(edition.sections.map((section) => [section.sectionId, section.items]));
  const paged = paper.sections
    .map((section) => ({ ...section, items: itemsBySection.get(section.id) ?? [] }))
    .filter(({ items }) => items.length > 0);
  const pageCount = paged.length + 1;
  const allItems = [...edition.frontPage, ...edition.sections.flatMap((section) => section.items)];
  const sourceCount = new Set(allItems.map((item) => item.article.sourceId)).size;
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
    sourceCount,
    pageCount,
  };
  if (edition.storyCount === 0) {
    return [masthead, { kind: "quietEdition", key: "quiet" }, end];
  }

  const columns = columnsThatFit(options.width, options.columnGap, options.fontScale);
  const space: ColumnSpace = {
    columns,
    columnWidth: (options.width - (columns - 1) * options.columnGap) / columns,
    columnGap: options.columnGap,
    fontScale: options.fontScale,
    measures: options.measures,
    measureText: options.measureText,
  };
  const names = new Map(paper.sections.map((section) => [section.id, section.name]));
  const frontPageSections = edition.frontPage.map(sectionOf);
  const [lead, ...secondaries] = edition.frontPage.map((item, position) => ({
    ...printed(item, bundle),
    section: names.get(frontPageSections[position] ?? "") ?? null,
  }));

  const rows: LayoutRow[] = [masthead];
  if (lead !== undefined) {
    rows.push({ kind: "lead", key: `lead:${lead.key}`, story: acrossPage(lead, options.measures.lead, options) });
  }
  rows.push(...(columns > 1 ? columnRows("front", secondaries, space, options) : oneByOne(secondaries, options)));

  rows.push({
    kind: "dailyCorner",
    key: "corner",
    moon: moonOn(bundle.date, paper.timezone),
    yearDay: dayOfYear(bundle.date),
  });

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
    rows.push(...sectionRows(section.sectionId, stories, space, options));
  }

  const gotNothing = paper.sections.filter(
    ({ id }) => !paged.some((section) => section.id === id) && !frontPageSections.includes(id),
  );
  if (gotNothing.length > 0) {
    rows.push({ kind: "nothingToday", key: "nothing", sections: gotNothing.map((section) => section.name) });
  }
  rows.push(end);
  const opening: LayoutRow = {
    kind: "opening",
    key: "opening",
    cutoff: edition.cutoff,
    timezone: paper.timezone,
    storyCount: edition.storyCount,
    minutes: minutesToLookThrough(rows.flatMap(storiesIn)),
  };
  return rows.toSpliced(1, 0, opening);
}
