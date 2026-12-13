import robotsParser from "robots-parser";

import { userAgent } from "./FetchFeed.ts";
import type { HostQueue } from "./HostQueue.ts";

export type RobotsCheck = (feedUrl: string) => Promise<boolean>;

const robotsTimeoutMs = 10_000;

/**
 * Checks a feed URL against its host's robots.txt, fetched once per host for the pass and through the
 * same host queue as the feeds. A missing robots.txt (4xx) allows everything. A robots.txt that cannot
 * be read (5xx or no answer) also allows the feed: feeds are published to be fetched, and the feed
 * request itself is still polite.
 */
export function createRobotsCheck(queue: HostQueue): RobotsCheck {
  const byOrigin = new Map<string, Promise<ReturnType<typeof robotsParser> | null>>();

  function robotsFor(origin: string, host: string): Promise<ReturnType<typeof robotsParser> | null> {
    const cached = byOrigin.get(origin);
    if (cached !== undefined) {
      return cached;
    }
    const robotsUrl = `${origin}/robots.txt`;
    const loaded = queue.run(host, async () => {
      try {
        const response = await fetch(robotsUrl, {
          headers: { "user-agent": userAgent },
          signal: AbortSignal.timeout(robotsTimeoutMs),
        });
        if (!response.ok) {
          await response.body?.cancel();
          return null;
        }
        return robotsParser(robotsUrl, await response.text());
      } catch {
        return null;
      }
    });
    byOrigin.set(origin, loaded);
    return loaded;
  }

  return async (feedUrl) => {
    const url = new URL(feedUrl);
    const robots = await robotsFor(url.origin, url.host);
    return robots?.isAllowed(feedUrl, userAgent) ?? true;
  };
}
