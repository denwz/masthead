import type { Paper } from "./Domain.ts";

const hourMs = 60 * 60 * 1000;
const dayMs = 24 * hourMs;
const deliveryTimePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;
const quarterHourPattern = /^([01]\d|2[0-3]):(00|15|30|45)$/;
const hourPattern = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3])$/;
const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A day of the week, counted as JavaScript does: 0 is Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * A delivery time and the timezone it is read in: a Paper's, or the reader's (docs/specs/010-your-morning.md), who
 * can choose the days too (docs/specs/021-your-whole-morning.md, step 3). Without `days` a paper comes every day.
 */
export type DeliveryClock = Pick<Paper, "deliveryTime" | "timezone"> & { days?: readonly Weekday[] };

/** An hourly Edition is on time when published within this long of the top of its hour (spec 010, item 9). */
export const onTimeMs = 30 * 60 * 1000;

/** The delivery time a reader starts with (spec 010, item 6). */
export const firstDeliveryTime = "06:30";

type LocalDate = { year: number; month: number; day: number };

function partsIn(formatter: Intl.DateTimeFormat, instant: number): Record<string, number> {
  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(new Date(instant))) {
    parts[part.type] = Number(part.value);
  }
  return parts;
}

/** How far the zone's wall clock is ahead of UTC at an instant. */
function offsetAt(formatter: Intl.DateTimeFormat, instant: number): number {
  const local = partsIn(formatter, instant);
  const wallClock = Date.UTC(
    local.year as number,
    (local.month as number) - 1,
    local.day as number,
    local.hour as number,
    local.minute as number,
    local.second as number,
  );
  return wallClock - Math.floor(instant / 1000) * 1000;
}

const offsetSearchMs = 14 * 60 * 60 * 1000;

/**
 * The instant a local date and time happen in the zone, tried with the offsets in force half a day before
 * and after. A time the clocks repeat is its later instant. A time the clocks skip comes out an hour later,
 * on the same day, whether the clocks skip it going east of UTC (Cairo) or west (Santiago, at midnight).
 */
function instantOf(formatter: Intl.DateTimeFormat, date: LocalDate, hour: number, minute: number): number {
  const asIfUtc = Date.UTC(date.year, date.month - 1, date.day, hour, minute);
  const before = offsetAt(formatter, asIfUtc - offsetSearchMs);
  const after = offsetAt(formatter, asIfUtc + offsetSearchMs);
  const happens = [after, before].find((offset) => offsetAt(formatter, asIfUtc - offset) === offset);
  return asIfUtc - (happens ?? before);
}

function shiftedDay(date: LocalDate, days: number): LocalDate {
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day) + days * dayMs);
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
}

/** The date itself when a paper comes on it; otherwise the nearest such day after it (1) or before it (-1). */
function deliveryDay({ days }: DeliveryClock, date: LocalDate, direction: 1 | -1): LocalDate {
  if (days?.length === 0) {
    throw new Error("A paper needs at least one day to come on");
  }
  const isFree = ({ year, month, day }: LocalDate): boolean =>
    days !== undefined && !days.includes(new Date(Date.UTC(year, month - 1, day)).getUTCDay() as Weekday);
  let day = date;
  while (isFree(day)) {
    day = shiftedDay(day, direction);
  }
  return day;
}

function followingDay(date: LocalDate): LocalDate {
  return shiftedDay(date, 1);
}

function wallClockFormatter(timezone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
}

type Clock = { formatter: Intl.DateTimeFormat; hour: number; minute: number };

function clockOf(paper: DeliveryClock): Clock {
  const match = deliveryTimePattern.exec(paper.deliveryTime);
  if (match === null) {
    throw new Error(`Delivery time must be HH:MM, got "${paper.deliveryTime}"`);
  }
  return { formatter: wallClockFormatter(paper.timezone), hour: Number(match[1]), minute: Number(match[2]) };
}

function localDayOf(formatter: Intl.DateTimeFormat, instant: number): LocalDate {
  const local = partsIn(formatter, instant);
  return { year: local.year as number, month: local.month as number, day: local.day as number };
}

/** The Paper's delivery time on the day the instant falls on, where the Paper is read. */
export function deliveryOn(paper: DeliveryClock, instant: number): number {
  const { formatter, hour, minute } = clockOf(paper);
  return instantOf(formatter, localDayOf(formatter, instant), hour, minute);
}

/** The Edition's own delivery: the first delivery time at or after its cutoff. */
export function ownDelivery(clock: DeliveryClock, cutoff: number): number {
  const { formatter, hour, minute } = clockOf(clock);
  const cutoffDay = localDayOf(formatter, cutoff);
  const sameDay = instantOf(formatter, cutoffDay, hour, minute);
  return sameDay >= cutoff ? sameDay : instantOf(formatter, followingDay(cutoffDay), hour, minute);
}

/**
 * When the Edition after this one is delivered. This Edition is delivered at the first delivery time at
 * or after its cutoff; the next one comes at the same local time the following day.
 */
export function nextDelivery(clock: DeliveryClock, cutoff: number): number {
  const { formatter, hour, minute } = clockOf(clock);
  return instantOf(formatter, followingDay(localDayOf(formatter, ownDelivery(clock, cutoff))), hour, minute);
}

/** The latest delivery at or before the instant: today's once it has passed, until then the one before. */
export function lastDelivery(clock: DeliveryClock, now: number): number {
  const { formatter, hour, minute } = clockOf(clock);
  const last = deliveryDay(clock, localDayOf(formatter, now), -1);
  const delivery = instantOf(formatter, last, hour, minute);
  return delivery <= now ? delivery : instantOf(formatter, deliveryDay(clock, shiftedDay(last, -1), -1), hour, minute);
}

/** The first delivery on a day after a local date, "YYYY-MM-DD", where the clock is read. */
export function deliveryAfter(clock: DeliveryClock, date: string): number {
  const match = datePattern.exec(date);
  if (match === null) {
    throw new Error(`Date must be YYYY-MM-DD, got "${date}"`);
  }
  const { formatter, hour, minute } = clockOf(clock);
  const day = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  return instantOf(formatter, deliveryDay(clock, followingDay(day), 1), hour, minute);
}

function dateText({ year, month, day }: LocalDate): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** What a clock on the wall shows in the zone, "YYYY-MM-DDTHH:MM". */
export function wallClock(instant: number, timezone: string): string {
  const formatter = wallClockFormatter(timezone);
  const local = partsIn(formatter, instant);
  const time = [local.hour, local.minute].map((part) => String(part).padStart(2, "0")).join(":");
  return `${dateText(localDayOf(formatter, instant))}T${time}`;
}

/** How many arrivals the phone is told of ahead: a week (docs/specs/011-morning-notification.md, item 6). */
export const arrivalsAhead = 7;

/**
 * When the reader's next Editions arrive in the week ahead, as their own clock will show it, from the Edition after
 * the last one received (spec 011, items 5 and 6). Deliveries that have passed are left out, and so are
 * those after the date in `until`.
 */
export function arrivals(
  clock: DeliveryClock,
  { received, now, until }: { received: string | null; now: number; until?: string },
): string[] {
  const { formatter } = clockOf(clock);
  const today = localDayOf(formatter, now);
  const yesterday = dateText(shiftedDay(today, -1));
  const inAWeek = dateText(shiftedDay(today, arrivalsAhead));
  let day = received !== null && received > yesterday ? received : yesterday;
  const week: string[] = [];
  while (week.length < arrivalsAhead) {
    const delivery = deliveryAfter(clock, day);
    const arrival = wallClock(delivery, clock.timezone);
    day = arrival.slice(0, 10);
    if (day > (until ?? inAWeek)) {
      break;
    }
    if (delivery > now) {
      week.push(arrival);
    }
  }
  return week;
}

/** Whether a delivery time is one a reader can choose: a quarter hour, 00:00 to 23:45 (spec 010, item 6). */
export function isQuarterHour(time: string): boolean {
  return quarterHourPattern.test(time);
}

/** A delivery time a quarter hour later (1) or earlier (-1), wrapping past midnight (spec 010, decision 6). */
export function stepDeliveryTime(time: string, direction: 1 | -1): string {
  if (!isQuarterHour(time)) {
    throw new Error(`Delivery time must be a quarter hour, got "${time}"`);
  }
  const minutesInDay = 24 * 60;
  const minutes =
    (Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + direction * 15 + minutesInDay) % minutesInDay;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * Whether what was cut off then only stands in for the paper of this delivery, being more than a day newer. A reader
 * with papers on a few days a week can come back when the files of their last delivery have been deleted (spec 021,
 * step 3). With a paper every day the next delivery always comes first.
 */
export function standsIn(cutoff: number, delivery: number): boolean {
  return cutoff - delivery > dayMs;
}

/** The UTC hour an instant falls in, "YYYY-MM-DDTHH": the name of an hourly Edition (spec 010, item 1). */
export function editionHour(instant: number): string {
  return new Date(instant).toISOString().slice(0, 13);
}

/** When an hourly Edition's hour starts. */
export function hourStart(hour: string): number {
  if (!hourPattern.test(hour)) {
    throw new Error(`Hour must be YYYY-MM-DDTHH, got "${hour}"`);
  }
  return Date.parse(`${hour}:00:00Z`);
}

/** The hourly Edition for a delivery: the UTC hour that starts one hour before it (spec 010, item 4). */
export function readerHour(delivery: number): string {
  return editionHour(delivery - hourMs);
}
