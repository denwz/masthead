const hourMs = 60 * 60 * 1000;
const longestWaitMs = 24 * hourMs;
/** Half an hour short of three hours, so that a pass starting a little early still tries by then. */
const longestUnansweredWaitMs = 2.5 * hourMs;

/** When a 429 or 503 response says to come back, as a time; null if it says nothing usable. */
export function retryAfter(header: string | null, now: Date): Date | null {
  if (header === null) {
    return null;
  }
  const value = header.trim();
  const waitMs = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now.getTime();
  if (Number.isNaN(waitMs) || waitMs <= 0) {
    return null;
  }
  return new Date(now.getTime() + Math.min(waitMs, longestWaitMs));
}

/**
 * When to try a failing source again. The first failure waits only for the next hourly pass;
 * after that the wait doubles from two hours, up to a day, or up to the pass three hours on if the
 * publisher's server never answered.
 */
export function nextAttemptAfterFailure(consecutiveFailures: number, now: Date, answered: boolean): Date | null {
  if (consecutiveFailures < 2) {
    return null;
  }
  const waitMs = Math.min(2 ** (consecutiveFailures - 1) * hourMs, answered ? longestWaitMs : longestUnansweredWaitMs);
  return new Date(now.getTime() + waitMs);
}
