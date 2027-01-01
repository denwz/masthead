import { editionDate } from "./Bundle.ts";
import { wallClock } from "./Delivery.ts";
import { checked, fail, flag, type Fields, listAt, objectAt, text } from "./Parse.ts";

/** One of the phone's calendars, such as "Work" of the account "Gmail". */
export type CalendarName = { id: string; title: string; account: string };

/**
 * What the reader set for "Your day" (docs/specs/021-your-whole-morning.md, step 2). It names the calendars that are
 * left out and not those that are shown, so that a new calendar appears without a question.
 */
export type YourDay = { isOn: boolean; leftOut: CalendarName[] };

export const yourDayOff: YourDay = { isOn: false, leftOut: [] };
export const yourDayVersion = 1;

/** One entry of the phone's calendar. The times are "HH:MM" on the phone's clock, null when it began or ends on another day. */
export type Appointment = { title: string; isAllDay: boolean; starts: string | null; ends: string | null };

/** The day whose appointments a paper prints, "YYYY-MM-DD", and how it stands to the phone's own date. */
export type DayShown = { date: string; is: "today" | "tomorrow" };

/** The hour an Edition is cut off in starts an hour before the hour it is delivered in (spec 010, item 4). */
const hourMs = 60 * 60 * 1000;
const dayMs = 24 * 60 * 60 * 1000;
/** A paper that is delivered from this time on is read in the evening, and speaks of the next day. */
const eveningPaperFrom = "15:00";

/**
 * Today by the phone's date, or tomorrow in a paper that was delivered or printed today at 15:00 or later. A paper of another day
 * always speaks of today. The phone's timezone is the one of this moment: the paper may be from before a trip.
 */
export function dayShown(
  paper: { date: string; cutoff: number; timezone: string; printedAt?: number },
  now: number,
  phoneTimezone: string,
): DayShown {
  const today = editionDate(now, phoneTimezone);
  const delivered = wallClock(paper.printedAt ?? paper.cutoff + hourMs, paper.timezone);
  return paper.date === today && delivered >= `${today}T${eveningPaperFrom}`
    ? { date: new Date(Date.parse(today) + dayMs).toISOString().slice(0, 10), is: "tomorrow" }
    : { date: today, is: "today" };
}

/**
 * The calendars to leave out, by the identifiers they have now. iOS gives a calendar a new one after a full sync and
 * on a new phone, so one whose identifier is gone is found by its name and account.
 */
export function leftOutNow(leftOut: readonly CalendarName[], calendars: readonly CalendarName[]): string[] {
  return leftOut.flatMap(({ id, title, account }) =>
    calendars.some((calendar) => calendar.id === id)
      ? [id]
      : calendars
          .filter((calendar) => calendar.title === title && calendar.account === account)
          .map((found) => found.id),
  );
}

/** What fills the whole day comes first, then what began before it, then the others by the time they start. */
export function inOrder(appointments: readonly Appointment[]): Appointment[] {
  const place = ({ isAllDay, starts, ends }: Appointment): string =>
    isAllDay || (starts === null && ends === null) ? "" : (starts ?? "00:00");
  return [...appointments].sort((a, b) => (place(a) < place(b) ? -1 : place(a) > place(b) ? 1 : 0));
}

/** A calendar and its account may have no name. */
function nameAt(fields: Fields, key: string, path: string): string {
  return fields[key] === "" ? "" : text(fields, key, path);
}

/**
 * The appointments that get a line when there is no room for all, in their order: those still to come before those
 * that are over at `clock`, "HH:MM", which is null for another day.
 */
export function firstLines(appointments: readonly Appointment[], most: number, clock: string | null): Appointment[] {
  const isOver = ({ isAllDay, ends }: Appointment): boolean =>
    clock !== null && !isAllDay && ends !== null && ends <= clock;
  const chosen = [...appointments.filter((one) => !isOver(one)), ...appointments.filter(isOver).reverse()].slice(
    0,
    most,
  );
  return appointments.filter((one) => chosen.includes(one));
}

export type ParsedYourDay = { ok: true; yourDay: YourDay } | { ok: false; reason: string };

/** What the phone keeps of the reader's choice, checked. */
export function parseYourDay(json: unknown): ParsedYourDay {
  const result = checked((): YourDay => {
    const fields = objectAt(json, "yourDay");
    if (fields.version !== yourDayVersion) {
      return fail("yourDay.version", `is not ${yourDayVersion}`);
    }
    return {
      isOn: flag(fields, "isOn", "yourDay"),
      leftOut: listAt(fields.leftOut, "yourDay.leftOut").map((entry, index) => {
        const path = `yourDay.leftOut[${index}]`;
        const calendar = objectAt(entry, path);
        return {
          id: text(calendar, "id", path),
          title: nameAt(calendar, "title", path),
          account: nameAt(calendar, "account", path),
        };
      }),
    };
  });
  return result.ok ? { ok: true, yourDay: result.value } : result;
}
