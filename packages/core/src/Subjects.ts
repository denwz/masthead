import { type OwnPaper, ownPaperFrom } from "./OwnPaper.ts";
import { type StarterSection, starterPapers } from "./StarterPapers.ts";

/**
 * What a new reader can choose to read about (docs/specs/021-your-whole-morning.md, step 6), each a Section with the
 * sources we have for it. Only subjects that these sources fill on most days are here, and a source feeds one of them.
 */
export const subjects: readonly StarterSection[] = [
  {
    id: "world",
    name: "World",
    budget: 6,
    sourceIds: ["global-voices", "the-conversation", "conversation-us", "conversation-canada", "conversation-africa"],
  },
  {
    id: "politics",
    name: "Politics",
    budget: 5,
    sourceIds: ["govuk-news", "commons-library", "lords-library", "conversation-uk", "govuk-fcdo", "council-eu"],
  },
  { id: "science", name: "Science", budget: 5, sourceIds: ["futurity", "nsf", "conversation-tech"] },
  { id: "space", name: "Space", budget: 5, sourceIds: ["nasa", "eso", "noirlab"] },
  { id: "ai", name: "AI", budget: 5, sourceIds: ["epoch-ai", "conversation-ai"] },
  {
    id: "rights-online",
    name: "Rights online",
    budget: 5,
    sourceIds: ["eff", "wikimedia-diff", "ncsc", "nist", "post-parliament"],
  },
  { id: "nature", name: "Nature", budget: 5, sourceIds: ["mongabay"] },
  { id: "arts", name: "Arts", budget: 5, sourceIds: ["conversation-arts", "global-voices-arts"] },
  {
    id: "history",
    name: "History",
    budget: 5,
    sourceIds: ["loc-blog", "loc-folklife", "public-domain-review", "wellcome-stories", "nara-todays-document"],
  },
];

/** Ticked for a new reader, so that one tap prints a good paper: the ones our sources fill on every day. */
export const subjectsAtFirst: readonly string[] = ["world", "arts", "history"];

/** The reader's own Paper with a Section for each of these subjects, in the order of the list. */
export function paperOfSubjects(subjectIds: readonly string[]): OwnPaper {
  const sections = subjects.filter((subject) => subjectIds.includes(subject.id));
  if (sections.length === 0) {
    throw new Error("A paper needs at least one subject.");
  }
  const [starter] = starterPapers;
  return { from: starter.id, paper: { ...ownPaperFrom({ ...starter, sections }), name: "Slowpaper" } };
}
