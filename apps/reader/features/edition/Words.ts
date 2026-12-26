import type { IndexedSection, LayoutRow } from "@slowpaper/core";

type QuietSectionRow = Extract<LayoutRow, { kind: "quietSection" }>;
type EndRow = Extract<LayoutRow, { kind: "end" }>;

/** The bundle's "YYYY-MM-DD" as a calendar date. It is already the Paper's local date, so it is read in UTC. */
function calendarDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day));
}

const weekdayDayMonth = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const year = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", year: "numeric" });

/** The phone's own calendar date at this instant, "YYYY-MM-DD". */
export function localDate(now: number): string {
  const day = new Date(now);
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** "Monday, 14 December", with the day and month kept on one line. */
export function shortDate(date: string): string {
  const parts = Object.fromEntries(
    weekdayDayMonth.formatToParts(calendarDate(date)).map((part) => [part.type, part.value]),
  ) as Record<string, string>;
  return `${parts.weekday}, ${parts.day} ${parts.month}`;
}

/** "Monday, 14 December 2026", for the masthead. */
export function longDate(date: string): string {
  return `${shortDate(date).replace(" ", " ")} ${year.format(calendarDate(date))}`;
}

/** "06:30", in the Paper's timezone. */
export function clockTime(instant: number, timezone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(instant));
}

function count(amount: number, one: string, many: string): string {
  return `${amount} ${amount === 1 ? one : many}`;
}

export function pageLine(page: number, pageCount: number): string {
  return `Page ${page} of ${pageCount}`;
}

export const indexLabel = "In this edition";

export function indexDetail(section: IndexedSection): string {
  return section.storyCount === 0
    ? `Quiet today, page ${section.page}`
    : `${count(section.storyCount, "story", "stories")}, page ${section.page}`;
}

export function quietSectionLine(row: QuietSectionRow): string {
  if (row.why === "nothing_arrived") {
    return `Quiet day in ${row.name}. Nothing from your sources since yesterday.`;
  }
  return row.onFrontPage === 1
    ? `Quiet day in ${row.name}. Its one story today is on the front page.`
    : `Quiet day in ${row.name}. Its ${row.onFrontPage} stories today are on the front page.`;
}

export function colophon(row: EndRow): { line: string; nextLine: string; detail: string } {
  return {
    line: `That’s the paper for ${shortDate(row.date)}.`,
    nextLine: `Next edition ${clockTime(row.nextDelivery, row.timezone)}.`,
    detail: `${count(row.storyCount, "story", "stories")} from ${row.sourceCount} of your sources, in ${count(row.pageCount, "page", "pages")}.`,
  };
}

export const quietEdition = {
  title: "A quiet day.",
  body: "Nothing new from your sources since yesterday’s paper.",
};

/** While a paper with sites the reader added is on its way, which takes longer than another paper (spec 017). */
export const beingPrinted = {
  title: "Your paper is being printed.",
  body: "The sites you added are sending their stories. It takes a few seconds.",
};

export const pressesJammed = {
  title: "The presses jammed.",
  body: "Today’s paper didn’t come through. It may take a moment to set right.",
  action: "Try again",
};

export const notArrived = {
  title: "Today’s paper hasn’t arrived.",
  body: "You’re offline, and this phone doesn’t have today’s paper yet. It will come through as soon as you’re back online.",
};

/** The line above a saved Edition read offline: today's, or an older one named by its date. */
export function offlineLine(date: string, current: boolean): string {
  return current
    ? "You’re offline. Today’s paper is already here."
    : `You’re offline. This is the paper for ${shortDate(date)}.`;
}

/** The line above yesterday's Edition while today's is running late (spec 005, item 7). */
export function lateLine(date: string): string {
  return `Today’s paper is running late. This is the paper for ${shortDate(date)}.`;
}
