import { Edition, Section, Story } from "./Types";

/**
 * Turns an edition into the flat list of rows the edition screen renders.
 * Deterministic: the same edition and column count always give the same
 * layout, so a printed edition never reshuffles between visits.
 */

export type StoryVariant = "secondary" | "brief";

export type Row =
  | { kind: "masthead"; key: string }
  | { kind: "lead"; key: string; story: Story; rail: Story[] }
  | { kind: "columns"; key: string; variant: StoryVariant; stories: Story[] }
  | { kind: "sectionIndex"; key: string }
  | { kind: "sectionHead"; key: string; section: Section }
  | { kind: "end"; key: string };

export type EditionLayout = {
  rows: Row[];
  sectionRowIndex: Record<string, number>;
};

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}

function pickLead(stories: Story[]): Story {
  return stories.find((story) => !!story.image) ?? stories[0];
}

export function layoutEdition(edition: Edition, columnCount: number, secondariesPerRow: number): EditionLayout {
  const isWide = columnCount > 1;
  const byId = new Map(edition.stories.map((story) => [story.id, story]));
  const frontLead = byId.get(edition.frontPage.leadId);
  const frontSecondaries = edition.frontPage.secondaryIds
    .map((id) => byId.get(id))
    .filter((story): story is Story => !!story);

  if (!frontLead) {
    throw new Error(`Front page lead ${edition.frontPage.leadId} is not in the edition.`);
  }

  const onFrontPage = new Set([frontLead.id, ...frontSecondaries.map((story) => story.id)]);
  const rows: Row[] = [{ kind: "masthead", key: "masthead" }];

  if (isWide) {
    rows.push({ kind: "lead", key: "front-lead", story: frontLead, rail: frontSecondaries.slice(0, 2) });
    rows.push({ kind: "columns", key: "front-row", variant: "secondary", stories: frontSecondaries.slice(2) });
  } else {
    rows.push({ kind: "lead", key: "front-lead", story: frontLead, rail: [] });
    chunk(frontSecondaries, secondariesPerRow).forEach((stories, index) => {
      rows.push({ kind: "columns", key: `front-row-${index}`, variant: "secondary", stories });
    });
  }
  rows.push({ kind: "sectionIndex", key: "section-index" });

  const sectionRowIndex: Record<string, number> = {};

  edition.sections.forEach((section) => {
    const remaining = edition.stories.filter(
      (story) => story.sectionId === section.id && !onFrontPage.has(story.id),
    );
    if (remaining.length === 0) {
      return;
    }

    sectionRowIndex[section.id] = rows.length;
    rows.push({ kind: "sectionHead", key: `head-${section.id}`, section });

    const lead = pickLead(remaining);
    const rest = remaining.filter((story) => story.id !== lead.id);
    const railSize = isWide ? 2 : 0;
    rows.push({ kind: "lead", key: `lead-${section.id}`, story: lead, rail: rest.slice(0, railSize) });

    const afterRail = rest.slice(railSize);
    const secondaries = afterRail.slice(0, isWide ? 3 : 2);
    const briefs = afterRail.slice(secondaries.length);

    chunk(secondaries, isWide ? secondaries.length : secondariesPerRow).forEach((stories, index) => {
      rows.push({ kind: "columns", key: `secondary-${section.id}-${index}`, variant: "secondary", stories });
    });
    chunk(briefs, columnCount).forEach((stories, index) => {
      rows.push({ kind: "columns", key: `briefs-${section.id}-${index}`, variant: "brief", stories });
    });
  });

  rows.push({ kind: "end", key: "end" });
  return { rows, sectionRowIndex };
}
