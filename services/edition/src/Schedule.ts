import { deliveryOn, editionDate } from "@masthead/core";

import type { ProvisionalPaper } from "./Paper.ts";

/** Editions are built this long before delivery (spec 005, decision 3). */
export const buildLeadMs = 60 * 60 * 1000;

export type PaperClock = Pick<ProvisionalPaper, "id" | "deliveryTime" | "timezone">;

/** The date of the Edition a Paper delivers on the local day of `now`. */
export function todayFor(paper: PaperClock, now: number): string {
  return editionDate(now, paper.timezone);
}

/** Today's Edition is due once its build time has passed and it has not been published. */
export function isDue(paper: PaperClock, now: number, published: boolean): boolean {
  return !published && now >= deliveryOn(paper, now) - buildLeadMs;
}

/** Today's Edition is late once its delivery time has passed and it has not been published. */
export function isLate(paper: PaperClock, now: number, published: boolean): boolean {
  return !published && now >= deliveryOn(paper, now);
}

/**
 * How many minutes after the delivery time an Edition published at `publishedAt` arrived: 0 when on
 * time, and at least 1 when late at all, so a few seconds late still counts.
 */
export function minutesLate(paper: PaperClock, publishedAt: number): number {
  const lateMs = publishedAt - deliveryOn(paper, publishedAt);
  return lateMs <= 0 ? 0 : Math.max(1, Math.floor(lateMs / (60 * 1000)));
}
