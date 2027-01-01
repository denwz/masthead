import type { Paper, PaperSource } from "./Domain.ts";

/** A Section of a Starter Paper, with the catalogue sources that feed it. */
export type StarterSection = {
  id: string;
  name: string;
  /** Most stories the Section holds, Front Page stories included. */
  budget: number;
  sourceIds: readonly string[];
};

/** A curated Paper that gets a reader reading in five seconds (docs/specs/007-starter-papers.md, item 1). */
export type StarterPaper = {
  id: string;
  name: string;
  /** One line for the shelf. */
  description: string;
  sections: readonly StarterSection[];
  /** Sources whose stories count for less in this Paper; every other source is "normal". */
  occasionalSourceIds?: readonly string[];
  /** Local time of day, "HH:MM". */
  deliveryTime: string;
  /** IANA time zone, such as "Europe/London". */
  timezone: string;
};

const deliveryTime = "06:30";
const timezone = "Europe/London";

/** The Starter Papers in shelf order, which never changes with what readers pick (tenet 1). */
export const starterPapers: readonly [StarterPaper, ...StarterPaper[]] = [
  {
    id: "morning-brief",
    name: "The Morning Brief",
    description: "The day’s news, the world, science, culture and sport, in one paper.",
    sections: [
      {
        id: "news",
        name: "News",
        budget: 8,
        sourceIds: ["govuk-news", "commons-library", "lords-library", "conversation-uk", "conversation-us"],
      },
      {
        id: "world",
        name: "World",
        budget: 6,
        sourceIds: ["global-voices", "the-conversation", "conversation-canada", "conversation-africa"],
      },
      {
        id: "ai",
        name: "AI",
        budget: 5,
        sourceIds: ["epoch-ai", "conversation-ai"],
      },
      {
        id: "technology",
        name: "Science and technology",
        budget: 6,
        sourceIds: ["eff", "conversation-tech", "post-parliament", "ncsc", "futurity"],
      },
      {
        id: "sport",
        name: "Sport",
        budget: 5,
        sourceIds: ["conversation-sport", "conversation-sports-us", "global-voices-sport", "govuk-dcms"],
      },
      {
        id: "culture",
        name: "Culture",
        budget: 4,
        sourceIds: ["loc-blog", "public-domain-review", "wellcome-stories", "nara-todays-document"],
      },
    ],
    occasionalSourceIds: ["nara-todays-document"],
    deliveryTime,
    timezone,
  },
  {
    id: "world-desk",
    name: "The World Desk",
    description: "Governments, diplomacy and reporting from around the world.",
    sections: [
      {
        id: "governments",
        name: "Governments",
        budget: 6,
        sourceIds: ["govuk-fcdo", "council-eu", "commons-library", "lords-library"],
      },
      {
        id: "around-the-world",
        name: "Around the world",
        budget: 6,
        sourceIds: ["global-voices", "mongabay", "the-conversation"],
      },
    ],
    deliveryTime,
    timezone,
  },
  {
    id: "technology-ledger",
    name: "The Technology Ledger",
    description: "Space, science, digital rights and security.",
    sections: [
      { id: "space", name: "Space", budget: 5, sourceIds: ["nasa", "eso", "noirlab"] },
      {
        id: "science",
        name: "Science",
        budget: 6,
        sourceIds: ["nsf", "futurity", "conversation-tech", "post-parliament"],
      },
      {
        id: "digital",
        name: "Digital rights and security",
        budget: 5,
        sourceIds: ["eff", "wikimedia-diff", "nist", "ncsc"],
      },
    ],
    deliveryTime,
    timezone,
  },
  {
    id: "culture-review",
    name: "The Culture Review",
    description: "The arts, and stories from libraries, archives and museums.",
    sections: [
      { id: "arts", name: "Arts", budget: 6, sourceIds: ["conversation-arts", "global-voices-arts", "govuk-dcms"] },
      {
        id: "archives",
        name: "Archives",
        budget: 6,
        sourceIds: ["loc-blog", "loc-folklife", "public-domain-review", "wellcome-stories", "nara-todays-document"],
      },
    ],
    deliveryTime,
    timezone,
  },
];

/** The Starter Paper with this id, or null when there is none, such as a retired Paper's id. */
export function findStarterPaper(id: string): StarterPaper | null {
  return starterPapers.find((paper) => paper.id === id) ?? null;
}

/** A Starter Paper's sources, each with its Section and trust. */
export function starterSources(definition: StarterPaper): PaperSource[] {
  return definition.sections.flatMap((section) =>
    section.sourceIds.map((sourceId): PaperSource => ({
      sourceId,
      trust: definition.occasionalSourceIds?.includes(sourceId) ? "occasional" : "normal",
      sectionId: section.id,
    })),
  );
}

/** The Paper the edition builder assembles, from the sources that are still active in the catalogue. */
export function paperOf(definition: StarterPaper, activeSourceIds: ReadonlySet<string>): Paper {
  return {
    id: definition.id,
    name: definition.name,
    sections: definition.sections.map(({ id, name, budget }) => ({ id, name, budget })),
    sources: starterSources(definition).filter((source) => activeSourceIds.has(source.sourceId)),
    rules: [],
    deliveryTime: definition.deliveryTime,
    timezone: definition.timezone,
  };
}
