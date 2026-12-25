import type { EditionBundle } from "./Bundle.ts";
import { readsFromRight } from "./Direction.ts";
import type { Article, EditionItem } from "./Domain.ts";
import { isUsableStandfirst } from "./Text.ts";

/** How a story is printed, from what it has: an image, a usable standfirst, or neither. */
export type StoryTemplate = "picture" | "text" | "brief";

/** A story as the screen prints it. Its standfirst is set only when it is worth printing. */
export type PrintedStory = {
  key: string;
  template: StoryTemplate;
  headline: string;
  standfirst: string | null;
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
  /** The Section's stories that the Front Page took. */
  onFrontPage: number;
};

/** Dates are the bundle's "YYYY-MM-DD" and times epoch milliseconds: the app writes the words. */
export type LayoutRow =
  | { kind: "masthead"; key: "masthead"; paperName: string; date: string; timezone: string; pageCount: number | null }
  | { kind: "lead"; key: string; story: PrintedStory }
  | { kind: "storyRow"; key: string; stories: PrintedStory[] }
  | { kind: "sectionIndex"; key: "index"; sections: IndexedSection[] }
  | { kind: "sectionHead"; key: string; sectionId: string; name: string; page: number; pageCount: number }
  | { kind: "story"; key: string; story: PrintedStory; first: boolean }
  | {
      kind: "quietSection";
      key: string;
      sectionId: string;
      name: string;
      why: "nothing_arrived" | "on_front_page";
      onFrontPage: number;
    }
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
  /** Secondary stories side by side on the Front Page. */
  columns: 1 | 2;
  /** The reader's text size, as a multiple of the default. */
  fontScale: number;
  /** From this text size every row holds one story (packages/ui `singleColumnFontScale`). */
  singleColumnFontScale: number;
};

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

/**
 * Turns an Edition into the rows the screen draws, from the masthead to the end. The same bundle and
 * options always give the same rows, so a printed Edition never reshuffles.
 */
export function layoutEdition(bundle: EditionBundle, options: LayoutOptions): LayoutRow[] {
  const { edition, paper } = bundle;
  const pageCount = paper.sections.length + 1;
  const masthead = (pages: number | null): LayoutRow => ({
    kind: "masthead",
    key: "masthead",
    paperName: paper.name,
    date: bundle.date,
    timezone: paper.timezone,
    pageCount: pages,
  });
  const allItems = [...edition.frontPage, ...edition.sections.flatMap((section) => section.items)];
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
    return [masthead(null), { kind: "quietEdition", key: "quiet" }, end];
  }

  const rows: LayoutRow[] = [masthead(pageCount)];
  const [lead, ...secondaries] = edition.frontPage;
  if (lead !== undefined) {
    rows.push({ kind: "lead", key: `lead:${lead.storyKey}`, story: printed(lead, bundle) });
  }
  const perRow = options.fontScale >= options.singleColumnFontScale ? 1 : options.columns;
  for (let index = 0; index < secondaries.length; index += perRow) {
    rows.push({
      kind: "storyRow",
      key: `front:${index}`,
      stories: secondaries.slice(index, index + perRow).map((item) => printed(item, bundle)),
    });
  }

  const itemsBySection = new Map(edition.sections.map((section) => [section.sectionId, section.items]));
  const frontPageSections = edition.frontPage.map(sectionOf);
  const indexed: IndexedSection[] = paper.sections.map((section, position) => ({
    sectionId: section.id,
    name: section.name,
    page: position + 2,
    storyCount: itemsBySection.get(section.id)?.length ?? 0,
    onFrontPage: frontPageSections.filter((sectionId) => sectionId === section.id).length,
  }));
  rows.push({ kind: "sectionIndex", key: "index", sections: indexed });

  for (const section of indexed) {
    rows.push({
      kind: "sectionHead",
      key: `head:${section.sectionId}`,
      sectionId: section.sectionId,
      name: section.name,
      page: section.page,
      pageCount,
    });
    const items = itemsBySection.get(section.sectionId) ?? [];
    if (items.length === 0) {
      rows.push({
        kind: "quietSection",
        key: `quiet:${section.sectionId}`,
        sectionId: section.sectionId,
        name: section.name,
        why: section.onFrontPage > 0 ? "on_front_page" : "nothing_arrived",
        onFrontPage: section.onFrontPage,
      });
    }
    for (const [position, item] of items.entries()) {
      rows.push({ kind: "story", key: `story:${item.storyKey}`, story: printed(item, bundle), first: position === 0 });
    }
  }
  rows.push(end);
  return rows;
}
