import type { TrustTier } from "@slowpaper/core";

/** The editor's words (docs/specs/009-edit-your-paper.md, decision 6). */

export const editThisPaper = "Edit this paper";
/** Above "Edit this paper" at the end of the reader's first Edition (docs/specs/012-launch-essentials.md, item 4). */
export const makeItYours = { title: "Make it yours", line: "Choose its name, sections and sources." };
export const doneLabel = "Done";
export const cancelLabel = "Cancel";
export const saveLabel = "Save";
export const changesLine = "Changes print in tomorrow’s paper.";
/** While the reader makes their copy: it prints, with every change, once they are done. */
export const firstPrintLine = "Your paper prints when you’re done.";
export const sectionsHeading = "Sections";
export const addSectionLabel = "Add a section";
export const leftOutHeading = "Left out";
export const bringBackLabel = "Bring back";
export const leaveOutLabel = "Leave out a word or a source";
export const sourcesHeading = "Sources";
export const addSourceLabel = "Add a source";
export const addWordLabel = "Add a word";
export const removeLabel = "Remove";
export const addLabel = "Add";
export const fewerStories = "Fewer stories";
export const moreStories = "More stories";
/** A word matches as it is written (spec 017, item 5). */
export const wholeWordsLine = "A word with another ending often doesn’t count: “study” doesn’t find “studies”.";
export const wordsLine = `A story from any of your sources that mentions one of these comes here. ${wholeWordsLine}`;
/** For a source that left our list before the phone learned its name. */
export const unnamedSource = "A source without a name";
export const closingLine =
  "Nothing else decides what’s in your paper: not what you or anyone else reads, taps or shares.";

export const noSections = {
  title: "No sections yet",
  body: "Add a section, then choose the sources it takes stories from.",
};
export const noSources = "No sources yet. Add one, or a word to look for.";
export const noPaper = {
  title: "There’s no paper to edit",
  body: "Open a paper, then choose “Edit this paper” at the end of it.",
};
/** Said under the page's title when a change did not happen (decision 8). */
export const notSaved = "That change couldn’t be saved on this device, so it was undone. Try again.";
export const didNotFit = "That change doesn’t fit your paper, so nothing changed.";
export const sectionGone = {
  title: "This section is gone",
  body: "It was removed from your paper.",
};

export const trustWords: Record<TrustTier, string> = { trusted: "Trusted", normal: "Normal", occasional: "Occasional" };

export function budgetLabel(budget: number): string {
  return budget === 1 ? "Up to 1 story" : `Up to ${budget} stories`;
}

export const wordsHeading = (section: string): string => `Words ${section} looks for`;
export const trustGroupLabel = (source: string): string => `Trust in ${source}`;
export const removeNamed = (name: string): string => `Remove ${name}`;
export const renameNamed = (name: string): string => `Rename ${name}`;
export const moveUp = (name: string): string => `Move ${name} up`;
export const moveDown = (name: string): string => `Move ${name} down`;
export const bringBackNamed = (what: string): string => `Bring back ${what}`;
export const leftOutWord = (word: string): string => `Stories that mention “${word}”`;
export const quoted = (word: string): string => `“${word}”`;

export function removeSectionQuestion(name: string, sources: number): { title: string; body: string } {
  return {
    title: `Remove ${name}?`,
    body: `${name} and its ${sources === 1 ? "source" : `${sources} sources`} leave your paper.`,
  };
}
export const keepLabel = "Keep";

/** The add-a-source sheet. */
export const addSourceTitle = (section: string): string => `Add a source to ${section}`;
export const addSourceLine = "Each allows its stories to be shown here.";
export const inYourSection = (section: string): string => `In your ${section} section`;
export function printedIn(papers: string[]): string | undefined {
  if (papers.length === 0) {
    return undefined;
  }
  const last = papers.at(-1) as string;
  return `Printed in ${papers.length === 1 ? last : `${papers.slice(0, -1).join(", ")} and ${last}`}`;
}
export const catalogueOffline = {
  title: "You’re offline",
  body: "The list of sources can’t be shown. Try again when you’re back online.",
};
export const catalogueFailed = {
  title: "The list of sources didn’t arrive",
  body: "Try again in a moment.",
  action: "Try again",
};

/** The one-field sheet (decision 6). */
export const fieldWords = {
  renamePaper: { title: "Rename your paper", label: "Name" },
  addSection: { title: "Add a section", label: "Name" },
  renameSection: { title: "Rename this section", label: "Name" },
  addWord: { title: "A word this section looks for", label: "Word" },
  leaveOut: { title: "Leave out a word or a source", label: "Word" },
} as const;
export const leaveOutSourcesHeading = "Or leave out a source";
export const leaveOutSourceLabel = "Leave out";
export const alreadyThere = "That’s already in your paper.";
