/** How many tap-to-article timings the phone keeps (spec 006, item 7). */
export const keptTimings = 100;

/** One story opened: how long the finger was down, and how long the app took from its lifting to the first frame. */
export type TapTiming = { fingerMs: number; openingMs: number };

export type TimingSummary = {
  count: number;
  /** Both parts together, as the reader waits for them. */
  medianMs: number;
  p90Ms: number;
  fingerMedianMs: number;
  openingMedianMs: number;
};

export function addTiming(timings: readonly TapTiming[], timing: TapTiming): TapTiming[] {
  return [...timings, timing].slice(-keptTimings);
}

function median(sorted: readonly number[]): number {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2
    : (sorted[middle] as number);
}

function ascending(values: readonly number[]): number[] {
  return [...values].sort((a, b) => a - b);
}

/** The count, medians and 90th percentile (nearest rank) of the kept timings; null when there are none. */
export function timingSummary(timings: readonly TapTiming[]): TimingSummary | null {
  if (timings.length === 0) {
    return null;
  }
  const whole = ascending(timings.map(({ fingerMs, openingMs }) => fingerMs + openingMs));
  return {
    count: whole.length,
    medianMs: median(whole),
    p90Ms: whole[Math.ceil(0.9 * whole.length) - 1] as number,
    fingerMedianMs: median(ascending(timings.map(({ fingerMs }) => fingerMs))),
    openingMedianMs: median(ascending(timings.map(({ openingMs }) => openingMs))),
  };
}
