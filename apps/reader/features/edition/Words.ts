import {
  editionDate,
  type IndexedSection,
  type LayoutRow,
  type MoonDay,
  type MoonPhase,
  type Opening,
  parkedSection,
  type YearDay,
} from "@slowpaper/core";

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
const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long" });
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

const smallNumbers = [
  ...["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
  ...["thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"],
];
const tens = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** "forty-two", or figures from 100 on. */
function inWords(amount: number): string {
  if (amount >= 100) {
    return String(amount);
  }
  if (amount < 20) {
    return smallNumbers[amount] as string;
  }
  const unit = amount % 10;
  return `${tens[Math.floor(amount / 10) - 2]}${unit === 0 ? "" : `-${smallNumbers[unit]}`}`;
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const hourMs = 60 * 60 * 1000;

export type PartOfDay = "morning" | "afternoon" | "evening";

/**
 * When an Edition arrived: one to two hours after its cutoff (spec 010, item 4). It follows the Edition and not the
 * time set now, so choosing another time leaves today's paper as it is.
 */
export function partOfDay({ cutoff, timezone }: Pick<Opening, "cutoff" | "timezone">): PartOfDay {
  const hour = Number(clockTime(cutoff + hourMs, timezone).slice(0, 2));
  if (hour < 12) {
    return "morning";
  }
  return hour < 18 ? "afternoon" : "evening";
}

/** " Your three parked pages are on page two.", after what the paper holds; nothing without them (spec 021, step 1). */
function parkedWhere(parkedCount: number): string {
  if (parkedCount === 0) {
    return "";
  }
  return parkedCount === 1
    ? " Your parked page is on page two."
    : ` Your ${inWords(parkedCount)} parked pages are on page two.`;
}

/** "Good morning. Forty stories today, about seven minutes to look through." (spec 016, item 10) */
export function openingLine(row: Opening): string {
  const stories = `${capitalised(inWords(row.storyCount))} ${row.storyCount === 1 ? "story" : "stories"} today`;
  const minutes = row.minutes === 1 ? "a minute" : `${inWords(row.minutes)} minutes`;
  return `Good ${partOfDay(row)}. ${stories}, about ${minutes} to look through.${parkedWhere(row.parkedCount)}`;
}

const moonPhases: Record<MoonPhase, { on: string; after: string; before: string }> = {
  new: { on: "is new", after: "past new", before: "short of new" },
  firstQuarter: {
    on: "is at its first quarter",
    after: "past its first quarter",
    before: "short of its first quarter",
  },
  full: { on: "is full", after: "past full", before: "short of full" },
  lastQuarter: { on: "is at its last quarter", after: "past its last quarter", before: "short of its last quarter" },
};

/** "The moon is one day past full." (spec 016, item 11) */
export function moonLine({ phase, days }: MoonDay): string {
  const words = moonPhases[phase];
  if (days === 0) {
    return `The moon ${words.on}.`;
  }
  const apart = Math.abs(days);
  return `The moon is ${inWords(apart)} ${apart === 1 ? "day" : "days"} ${days > 0 ? words.after : words.before}.`;
}

/** "Day 359 of the year. Six to go." */
export function yearDayLine({ day, left }: YearDay): string {
  return `Day ${day} of the year. ${left === 0 ? "The last one." : `${capitalised(inWords(left))} to go.`}`;
}

export const dailyCornerLabel = "The day in small";

export const indexLabel = "In this edition";

export function indexDetail(section: IndexedSection): string {
  const [one, many] = section.sectionId === parkedSection.id ? ["link", "links"] : ["story", "stories"];
  return `${count(section.storyCount, one, many)}, page ${section.page}`;
}

/** Heads a Section's last stories (spec 016, item 3). */
export const inBriefLabel = "In brief";

/** "Nothing today for Sport or Culture.", above the end (spec 016, item 2). */
export function nothingTodayLine(sections: string[]): string {
  const last = sections.slice(-2).join(" or ");
  return `Nothing today for ${[...sections.slice(0, -2), last].join(", ")}.`;
}

/** "Next edition 06:30.", or "Next edition Friday 06:30." when it isn't the next day's (spec 021, step 3). */
function nextEditionLine({ date, nextDelivery, timezone }: EndRow): string {
  const time = clockTime(nextDelivery, timezone);
  const nextDate = calendarDate(editionDate(nextDelivery, timezone));
  const isTheNextDay = nextDate.getTime() - calendarDate(date).getTime() <= 24 * hourMs;
  return `Next edition ${isTheNextDay ? "" : `${weekday.format(nextDate)} `}${time}.`;
}

export function colophon(row: EndRow): { line: string; nextLine: string; detail: string } {
  return {
    line: `That’s the paper for ${shortDate(row.date)}.`,
    nextLine: nextEditionLine(row),
    detail: `${count(row.storyCount, "story", "stories")} from ${row.sourceCount} of your sources, in ${count(row.pageCount, "page", "pages")}.`,
  };
}

export const quietEdition = {
  title: "A quiet day.",
  body: (parkedCount: number): string =>
    `Nothing new from your sources since your last paper.${parkedWhere(parkedCount)}`,
};

/** While a paper with sites the reader added is on its way, which takes longer than another paper (spec 017). */
export const beingPrinted = {
  title: "Your paper is being printed.",
  body: "The sites you added are sending their stories. It takes a few seconds.",
};

/** "Print a paper now", at the end of the reader's own Paper (docs/specs/021-your-whole-morning.md, step 3). */
export const printNowWords = {
  action: "Print a paper now",
  printing: "Printing your paper…",
  printed: "Your new paper is printed.",
  nothingNew: "Nothing new has come in since this paper. We look for stories every hour.",
  stillWaiting: "No new stories yet, so what you parked waits for the next paper. We look for stories every hour.",
  offline: "You’re offline. A new paper needs a connection.",
  failed: "Your new paper didn’t come through. Try again in a moment.",
};

export const pressesJammed = {
  title: "The presses jammed.",
  body: "Your paper didn’t come through. It may take a moment to set right.",
  action: "Try again",
};

export const notArrived = {
  title: "Your paper hasn’t arrived.",
  body: "You’re offline, and this device doesn’t have it yet. It will come through as soon as you’re back online.",
};

/** The line above a saved Edition read offline: today's, or an older one named by its date. */
export function offlineLine(date: string, current: boolean): string {
  return current
    ? "You’re offline. Your paper is already here."
    : `You’re offline. This is the paper for ${shortDate(date)}.`;
}

/** The line above an older Edition while the reader's next one is running late (spec 005, item 7). */
export function lateLine(date: string): string {
  return `Your paper is running late. This is the paper for ${shortDate(date)}.`;
}
