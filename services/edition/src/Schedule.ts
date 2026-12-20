import { deliveryOn, hourStart, readerHour, type StarterPaper } from "@slowpaper/core";

const minuteMs = 60 * 1000;
const dayMs = 24 * 60 * minuteMs;

/** An hourly Edition is on time when published within this long of the top of its hour (spec 010, item 9). */
export const onTimeMs = 30 * minuteMs;

/** How long hourly Editions are kept, and hourly pools (spec 010, item 10). */
export const editionRetentionMs = 7 * dayMs;
export const poolRetentionMs = 2 * dayMs;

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
