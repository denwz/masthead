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

export const offlineNotice = "The full story needs a connection. Try again when you’re online.";

export const pageFailedNotice = "The publisher’s page didn’t open. Try again in a moment.";

export const notInPaper = {
  title: "Not in today’s paper",
  body: "The story this link points to isn’t in today’s Edition.",
  back: (paperName: string | null): string => (paperName === null ? "Open today’s paper" : `Back to ${paperName}`),
};
