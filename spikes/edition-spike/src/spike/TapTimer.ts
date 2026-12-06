/**
 * Spike-only measurement for P2: time from finger contact on a story to the
 * first frame of the article view. Not for production code.
 *
 * The touch timestamp comes from UIKit (UITouch.timestamp, system uptime in ms).
 * performance.now() is compared against it at press-in to check both use the
 * same clock; if they do not, the measurement falls back to the JS press time
 * and says so.
 */

type PendingTap = {
  startedAt: number;
  fromTouch: boolean;
  deliveryMs: number;
};

export type TapTiming = {
  totalMs: number;
  deliveryMs: number;
  fromTouch: boolean;
  medianMs: number;
  count: number;
};

const sameClockWindowMs = 500;

let pending: PendingTap | null = null;
const totals: number[] = [];

export function markStoryPressIn(touchTimestamp: number): void {
  const now = performance.now();
  const delivery = now - touchTimestamp;
  const fromTouch = delivery >= 0 && delivery < sameClockWindowMs;
  pending = {
    startedAt: fromTouch ? touchTimestamp : now,
    fromTouch,
    deliveryMs: fromTouch ? delivery : 0,
  };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

/** Call once the article has laid out; resolves on the next frame. */
export function finishArticleTiming(onResult: (timing: TapTiming) => void): void {
  const tap = pending;
  pending = null;
  if (!tap) {
    return;
  }
  requestAnimationFrame(() => {
    const totalMs = performance.now() - tap.startedAt;
    totals.push(totalMs);
    onResult({
      totalMs,
      deliveryMs: tap.deliveryMs,
      fromTouch: tap.fromTouch,
      medianMs: median(totals),
      count: totals.length,
    });
  });
}
