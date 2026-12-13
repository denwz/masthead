export type Clock = {
  now: () => number;
  sleep: (ms: number) => Promise<void>;
};

export const systemClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** The pause between two requests to one publisher host (docs/specs/002-seed-sources.md). */
export const politeGapMs = 10_000;

export type HostQueue = {
  /** Runs the request once every earlier request to this host has finished and the gap has passed. */
  run: <T>(host: string, request: () => Promise<T>) => Promise<T>;
};

/** Politeness for publishers: one request in flight per host, with a pause between them. */
export function createHostQueue({ gapMs, clock }: { gapMs: number; clock: Clock }): HostQueue {
  const tails = new Map<string, Promise<number>>();

  return {
    run: (host, request) => {
      const previous = tails.get(host);
      const result = (async () => {
        if (previous !== undefined) {
          const finishedAt = await previous;
          const waitMs = finishedAt + gapMs - clock.now();
          if (waitMs > 0) {
            await clock.sleep(waitMs);
          }
        }
        return request();
      })();
      tails.set(
        host,
        result.then(
          () => clock.now(),
          () => clock.now(),
        ),
      );
      return result;
    },
  };
}
