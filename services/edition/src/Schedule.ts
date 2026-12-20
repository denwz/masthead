import { deliveryOn, editionHour, hourStart, onTimeMs, readerHour, type StarterPaper } from "@slowpaper/core";

const minuteMs = 60 * 1000;
const hourMs = 60 * minuteMs;
const dayMs = 24 * hourMs;

/** How long hourly Editions are kept, and hourly pools (spec 010, item 10). */
export const editionRetentionMs = 7 * dayMs;
export const poolRetentionMs = 2 * dayMs;

/**
 * The cutoff of an Edition built for the hour at `now`: now, but never past the end of its hour, so a run
 * that crosses into the next hour cannot print an Edition after the deliveries its hour serves (spec 010,
 * item 4).
 */
export function hourCutoff(hour: string, now: number): number {
  return Math.min(now, hourStart(hour) + hourMs - 1);
}

/**
 * The hour a fallback run delivers: the last whose on-time mark has passed. GitHub starts the fallback late,
 * sometimes in the next hour; it then delivers the hour it was meant for, and never builds the new hour
 * before the hourly run's ingest pass (ADR 0008).
 */
export function fallbackHour(now: number): string {
  return editionHour(now - onTimeMs);
}

/**
 * How many minutes after the on-time mark of its hour an Edition published at `publishedAt` arrived: 0 when
 * on time, and at least 1 when late at all, so a few seconds late still counts.
 */
export function minutesLate(hour: string, publishedAt: number): number {
  const lateMs = publishedAt - (hourStart(hour) + onTimeMs);
  return lateMs <= 0 ? 0 : Math.max(1, Math.floor(lateMs / minuteMs));
}

/**
 * Whether this hour's Edition may be the Paper's dated Edition for its day: from the hour that serves the
 * Paper's own delivery time on that day, the Edition spec 005 published once a day. The first such hour to
 * publish keeps the dated path; later ones find it taken.
 */
export function isDatedHour(paper: Pick<StarterPaper, "deliveryTime" | "timezone">, hour: string): boolean {
  const start = hourStart(hour);
  return start >= hourStart(readerHour(deliveryOn(paper, start)));
}
