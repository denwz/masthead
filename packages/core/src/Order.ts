import type { Article } from "./Domain.ts";

/** A total order on strings that does not depend on the locale. */
export function compareText(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

/** The order articles arrive in: first seen, then id. */
export function byFirstSeen(a: Article, b: Article): number {
  return a.firstSeenAt - b.firstSeenAt || compareText(a.id, b.id);
}
