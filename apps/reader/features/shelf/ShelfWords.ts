import type { ShelfFrontPage } from "@slowpaper/core";

import { shortDate } from "../edition/Words";

/** The shelf on first launch (docs/specs/007-starter-papers.md, item 4). */
export const firstLaunch = {
  heading: "Pick your paper",
  line: "Four papers, printed this morning. Pick one to start; you can change it at the end of any edition.",
};

/** The shelf opened from the end of an Edition (item 6). */
export const switching = {
  heading: "Read another paper",
  line: "Today’s other papers. Pick one to switch to it; going back keeps your place.",
};

/** In place of the heading's line when the front pages cannot be fetched for want of a network (decision 9). */
export const offlineLine =
  "You’re offline, so today’s front pages can’t be shown. Pick a paper and it arrives when you’re back online.";

/** Under the page of the Paper being read (decision 10). */
export const readingThisOne = "You’re reading this one";

/** The quiet link under the colophon. */
export const readAnotherPaper = "Read another paper";

/** The shelf page of the reader's own Paper (spec 009, decision 11). */
export const ownPaperDescription = "Your own paper, printed on this device from your rules.";

/**
 * What VoiceOver reads for one page: the name, whether it is being read, the description and the lead with
 * its source, as a story in the Edition reads; the lead is today's or, for a quiet Paper, dated (decision 11).
 */
export function shelfPageLabel(
  page: { name: string; description: string; current: boolean; frontPage: ShelfFrontPage | null },
  today: string,
): string {
  const parts = [`${page.name}.`];
  if (page.current) {
    parts.push(`${readingThisOne}.`);
  }
  parts.push(page.description);
  if (page.frontPage !== null) {
    const when = page.frontPage.date === today ? "Today" : shortDate(page.frontPage.date);
    parts.push(`${when}: ${page.frontPage.lead.headline}. ${page.frontPage.lead.source}`);
  }
  return parts.join(" ");
}

/** When the reader's own Paper could not be read and was kept aside (spec 009, "Error"). */
export function ownPaperKeptAside(openedInstead: string | null): string {
  const kept = "Your own paper couldn’t be read, so it was put aside on this device.";
  return openedInstead === null ? `${kept} Pick a paper to read.` : `${kept} ${openedInstead} opened instead.`;
}
