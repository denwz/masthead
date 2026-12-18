import type { Paper } from "./Domain.ts";

const dayMs = 24 * 60 * 60 * 1000;
const deliveryTimePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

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

/**
 * The instant a local date and time happen in the zone. The offset is checked twice so the answer holds
 * on the days the clocks change; a time the clocks skip comes out an hour later, at the same instant.
 */
function instantOf(formatter: Intl.DateTimeFormat, date: LocalDate, hour: number, minute: number): number {
  const asIfUtc = Date.UTC(date.year, date.month - 1, date.day, hour, minute);
  const firstGuess = asIfUtc - offsetAt(formatter, asIfUtc);
  return asIfUtc - offsetAt(formatter, firstGuess);
}

function followingDay(date: LocalDate): LocalDate {
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day) + dayMs);
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
}

type Clock = { formatter: Intl.DateTimeFormat; hour: number; minute: number };

function clockOf(paper: Pick<Paper, "deliveryTime" | "timezone">): Clock {
  const match = deliveryTimePattern.exec(paper.deliveryTime);
  if (match === null) {
    throw new Error(`Delivery time must be HH:MM, got "${paper.deliveryTime}"`);
  }
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: paper.timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
  return { formatter, hour: Number(match[1]), minute: Number(match[2]) };
}

function localDayOf(formatter: Intl.DateTimeFormat, instant: number): LocalDate {
  const local = partsIn(formatter, instant);
  return { year: local.year as number, month: local.month as number, day: local.day as number };
}

/** The Paper's delivery time on the day the instant falls on, where the Paper is read. */
export function deliveryOn(paper: Pick<Paper, "deliveryTime" | "timezone">, instant: number): number {
  const { formatter, hour, minute } = clockOf(paper);
  return instantOf(formatter, localDayOf(formatter, instant), hour, minute);
}

/**
 * When the Edition after this one is delivered. This Edition is delivered at the first delivery time at
 * or after its cutoff; the next one comes at the same local time the following day.
 */
export function nextDelivery(paper: Pick<Paper, "deliveryTime" | "timezone">, cutoff: number): number {
  const { formatter, hour, minute } = clockOf(paper);
  const cutoffDay = localDayOf(formatter, cutoff);
  const ownDay = instantOf(formatter, cutoffDay, hour, minute) >= cutoff ? cutoffDay : followingDay(cutoffDay);
  return instantOf(formatter, followingDay(ownDay), hour, minute);
}
