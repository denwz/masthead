import { clockTime, shortDate } from "../edition/Words";

function dayIn(instant: number, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date(instant));
}

function dayBefore(date: string): string {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}

/** "Published 07:12", "Published yesterday, 21:40", or the day named when it is older, in the Paper's timezone. */
export function published(at: number, edition: { date: string; timezone: string }): string {
  const time = clockTime(at, edition.timezone);
  const day = dayIn(at, edition.timezone);
  if (day === edition.date) {
    return `Published ${time}`;
  }
  if (day === dayBefore(edition.date)) {
    return `Published yesterday, ${time}`;
  }
  return `Published ${shortDate(day)}, ${time}`;
}

export function fullStoryLabel(source: string): string {
  return `Read the full story at ${source}`;
}

/** The end of a story printed whole, up to its licence's name (docs/specs/014-full-stories.md, item 2). */
export function storyCredit(source: string, byline: string | null): string {
  const by = byline === null ? "" : ` by ${byline}`;
  return `This story${by} first appeared at ${source}. Its text is printed here in full, under`;
}

/** While the phone fetches a story's page (docs/specs/024-read-it-here.md). */
export function readingOn(source: string): string {
  return `Getting the rest from ${source}…`;
}

/** The end of a story from its publisher's page (docs/specs/024-read-it-here.md, item 5). */
export function pageCredit(source: string, author: string | null): string {
  const by = author === null ? "" : ` by ${author}`;
  return `This story${by} first appeared at ${source}.`;
}

/** What follows the credit of a text from a page, up to its licence's name if there is one. */
export function fetchedForYou({ hasLicence }: { hasLicence: boolean }): string {
  const fetched = "Your phone fetched it from there for you, and doesn’t keep it.";
  return hasLicence ? `${fetched} Its text is under` : fetched;
}

/** The licence is the text's: publishers also print pictures by others, under terms of their own. */
export const pictureTerms = "The picture above can have other terms.";

export const picturesLeftOut = "Pictures inside the story are left out.";

export function originalLabel(source: string): string {
  return `See it at ${source}`;
}

export const offlineNotice = "The full story needs a connection. Try again when you’re online.";

/** For a link in or under a story that is already here whole. */
export const linkOfflineNotice = "That page needs a connection. Try again when you’re online.";

export const mailFailedNotice = "No app on this device can write that email.";

export const pageFailedNotice = "The publisher’s page didn’t open. Try again in a moment.";

export const notInPaper = {
  title: "Not in your latest paper",
  body: "The story this link points to isn’t in your latest Edition.",
  back: (paperName: string | null): string => (paperName === null ? "Open your latest paper" : `Back to ${paperName}`),
};
