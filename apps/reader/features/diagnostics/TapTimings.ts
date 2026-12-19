/** How many tap-to-article timings the phone keeps (spec 006, item 7). */
export const keptTimings = 100;

export type TimingSummary = { count: number; medianMs: number; p90Ms: number };

export function addTiming(timings: readonly number[], milliseconds: number): number[] {
  return [...timings, milliseconds].slice(-keptTimings);
}

/** The count, median and 90th percentile (nearest rank) of the kept timings; null when there are none. */
export function timingSummary(timings: readonly number[]): TimingSummary | null {
  if (timings.length === 0) {
    return null;
  }
  const sorted = [...timings].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const medianMs =
    sorted.length % 2 === 0
      ? ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2
      : (sorted[middle] as number);
  const p90Ms = sorted[Math.ceil(0.9 * sorted.length) - 1] as number;
  return { count: sorted.length, medianMs, p90Ms };
}
