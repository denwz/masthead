/** Longer in one piece, and a tap would wait for it (tenet 5). A slow phone goes past it by one small step at most. */
const longestPieceMs = 12;

/** Cuts long work in pieces: `await` it wherever `isDue` says so, and taps and drawing go first. */
export function pauses(): { isDue: () => boolean; take: () => Promise<void> } {
  let until = performance.now() + longestPieceMs;
  return {
    isDue: () => performance.now() > until,
    take: () =>
      new Promise((resolve) => {
        setTimeout(() => {
          until = performance.now() + longestPieceMs;
          resolve();
        }, 0);
      }),
  };
}

let last: Promise<unknown> = Promise.resolve();

/** Does one piece of long work after another, so that many feeds arriving together don't fill the time between taps. */
export function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const next = last.then(work);
  last = next.catch(() => undefined);
  return next;
}
