/**
 * The design board's made-up Edition (spec 004, decision 4). Papers, places, people and publications are
 * fictional, so no publisher's text is stored in the repository.
 */
export type DesignStory = {
  id: string;
  headline: string;
  standfirst?: string;
  source: string;
  hasImage: boolean;
};

export type DesignSection = {
  id: string;
  name: string;
  page: number;
  stories: DesignStory[];
  /** Stories from this Section that the Front Page took. */
  onFrontPage: number;
};

export type DesignEdition = {
  paperName: string;
  date: string;
  shortDate: string;
  pageCount: number;
  nextEdition: string;
  lead: DesignStory;
  secondaries: DesignStory[];
  sections: DesignSection[];
};

const lead: DesignStory = {
  id: "lead",
  headline: "Coastal towns agree a shared plan to hold back winter storms",
  standfirst:
    "Eleven councils will pool their sea-defence budgets for the first time, after three storms in a month broke through walls from Saltmere to Hollin Bay.",
  source: "The Harbour Courier",
  hasImage: true,
};

const secondaries: DesignStory[] = [
  {
    id: "front-world",
    headline: "Varnia and Ostria reopen the river border after nine years",
    standfirst:
      "Ferries will cross twice a day from March. Traders on both banks say the paperwork is still the hard part.",
    source: "Northgate Review",
    hasImage: true,
  },
  {
    id: "front-technology",
    headline: "A town library now lends out soldering irons",
    standfirst:
      "Kellam's repair shelf has forty tools and a waiting list. Volunteers teach a class every Thursday evening.",
    source: "Meridian Weekly",
    hasImage: true,
  },
  {
    id: "front-sport",
    headline: "Hollin Bay women reach their first cup final",
    standfirst:
      "A late header from Ada Moreau settled a tense semi-final in front of a record home crowd on Sunday afternoon.",
    source: "Field and Stand",
    hasImage: false,
  },
  {
    id: "front-culture",
    headline: "The last letterpress printer on Quay Street takes an apprentice",
    source: "Lantern Arts",
    hasImage: true,
  },
];

const sections: DesignSection[] = [
  {
    id: "news",
    name: "News",
    page: 2,
    onFrontPage: 1,
    stories: [
      {
        id: "news-1",
        headline: "Night buses return to the Kellam valley routes",
        standfirst:
          "Three routes cut in the spring are back from Friday, after a petition gathered six thousand names.",
        source: "The Harbour Courier",
        hasImage: true,
      },
      {
        id: "news-2",
        headline: "Saltmere's new health centre opens a month early",
        standfirst: "It brings two surgeries and a pharmacy under one roof, and keeps the old clinic for blood tests.",
        source: "Valley Post",
        hasImage: false,
      },
      {
        id: "news-3",
        headline: "Water bills to rise less than expected next year",
        standfirst: "The regulator trimmed the increase after the utility missed two of its leakage targets.",
        source: "Northgate Review",
        hasImage: false,
      },
      { id: "news-4", headline: "Ferry timetable changes for the holidays", source: "Valley Post", hasImage: false },
      {
        id: "news-5",
        headline: "Council opens its budget consultation",
        source: "The Harbour Courier",
        hasImage: false,
      },
    ],
  },
  {
    id: "world",
    name: "World",
    page: 3,
    onFrontPage: 1,
    stories: [
      {
        id: "world-1",
        headline: "Ostrian farmers try a four-day market week",
        standfirst: "Stallholders say fewer, busier days sell more and leave time to work the land.",
        source: "Northgate Review",
        hasImage: true,
      },
      {
        id: "world-2",
        headline: "Island states sign a shared plan for fishing quotas",
        standfirst: "The agreement sets limits by season rather than by boat, and will be reviewed in two years.",
        source: "Atlas Dispatch",
        hasImage: false,
      },
      {
        id: "world-3",
        headline: "A new rail link halves the journey across the Varnian plain",
        standfirst: "The line took eleven years and runs four trains a day, all of them full in the first week.",
        source: "Atlas Dispatch",
        hasImage: false,
      },
      { id: "world-4", headline: "Elections called early in Ludmere", source: "Northgate Review", hasImage: false },
      { id: "world-5", headline: "Border museum reopens after restoration", source: "Atlas Dispatch", hasImage: false },
    ],
  },
  {
    id: "technology",
    name: "Technology",
    page: 4,
    onFrontPage: 1,
    stories: [
      {
        id: "technology-1",
        headline: "Solar canopies over car parks come through their first winter",
        standfirst:
          "Snow slid off the panels as designed, and the three sites still met two thirds of their December target. The council will decide on six more in spring.",
        source: "Meridian Weekly",
        hasImage: true,
      },
      {
        id: "technology-2",
        headline: "Why your phone's battery estimate is so often wrong",
        standfirst:
          "The number is a forecast built on the last few hours of use, and cold weather alone can knock a fifth off it.",
        source: "Gridline",
        hasImage: false,
      },
      {
        id: "technology-3",
        headline: "An open map of every public bench in Kellam",
        source: "Open Streets Journal",
        hasImage: false,
      },
      {
        id: "technology-4",
        headline: "Rail app shows platform numbers ten minutes earlier",
        source: "Gridline",
        hasImage: false,
      },
    ],
  },
  { id: "sport", name: "Sport", page: 5, onFrontPage: 1, stories: [] },
  {
    id: "culture",
    name: "Culture",
    page: 6,
    onFrontPage: 1,
    stories: [
      {
        id: "culture-1",
        headline: "A choir of three hundred sings the harbour lights on",
        standfirst: "The annual lighting moved indoors for the first time in twenty years, and nobody seemed to mind.",
        source: "Lantern Arts",
        hasImage: true,
      },
      {
        id: "culture-2",
        headline: "Quay Street bookshop turns its window over to local poets",
        standfirst: "A new poem goes up every Monday, typed on a card and signed by whoever wrote it.",
        source: "Lantern Arts",
        hasImage: false,
      },
      {
        id: "culture-3",
        headline: "Winter lectures at the Assembly Rooms open on Thursday",
        source: "Lantern Arts",
        hasImage: false,
      },
    ],
  },
];

export const designEdition: DesignEdition = {
  paperName: "The Masthead Daily",
  date: "Monday, 14 December 2026",
  shortDate: "Monday, 14\u00a0December",
  pageCount: 6,
  nextEdition: "06:30",
  lead,
  secondaries,
  sections,
};

export function allStories(edition: DesignEdition): DesignStory[] {
  return [edition.lead, ...edition.secondaries, ...edition.sections.flatMap((section) => section.stories)];
}
