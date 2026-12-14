import type { Paper, PaperSource, Section } from "@masthead/core";

/**
 * A Paper for development (spec 004, item 3): its Sections and settings, with each Section fed by one
 * Starter Paper grouping of the seed catalogue. The real Starter Papers replace it after spec 002.
 */
export type ProvisionalPaper = {
  id: string;
  name: string;
  sections: (Section & { grouping: string })[];
  deliveryTime: string;
  timezone: string;
};

export const mastheadDaily: ProvisionalPaper = {
  id: "masthead-daily",
  name: "The Masthead Daily",
  sections: [
    { id: "news", name: "News", budget: 6, grouping: "morning-brief" },
    { id: "world", name: "World", budget: 6, grouping: "world-desk" },
    { id: "technology", name: "Technology", budget: 5, grouping: "technology-ledger" },
    { id: "sport", name: "Sport", budget: 5, grouping: "sports-pages" },
    { id: "culture", name: "Culture", budget: 4, grouping: "culture-review" },
  ],
  deliveryTime: "06:30",
  timezone: "Europe/London",
};

export const provisionalPapers: readonly ProvisionalPaper[] = [mastheadDaily];

/** A catalogue source as the Paper needs it: its id and the Starter Paper groupings it belongs to. */
export type GroupedSource = { id: string; papers: readonly string[] };

/** The Paper, with every source whose first grouping has a Section placed in that Section. */
export function paperFrom(definition: ProvisionalPaper, catalogue: readonly GroupedSource[]): Paper {
  const sectionByGrouping = new Map(definition.sections.map((section) => [section.grouping, section.id]));
  const sources: PaperSource[] = [];
  for (const source of catalogue) {
    const sectionId = sectionByGrouping.get(source.papers[0] ?? "");
    if (sectionId !== undefined) {
      sources.push({ sourceId: source.id, trust: "normal", sectionId });
    }
  }
  return {
    id: definition.id,
    name: definition.name,
    sections: definition.sections.map(({ id, name, budget }) => ({ id, name, budget })),
    sources,
    rules: [],
    deliveryTime: definition.deliveryTime,
    timezone: definition.timezone,
  };
}
