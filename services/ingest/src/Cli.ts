import { withdrawnSources } from "@slowpaper/core";
import { openConfiguredDatabase } from "@slowpaper/db";

import { seedSources } from "../seed/Sources.ts";
import { createHostQueue, politeGapMs, systemClock } from "./HostQueue.ts";
import { mostSourcesFail, retentionDays, runPass } from "./Pass.ts";
import { createRobotsCheck } from "./Robots.ts";

const { database, description } = await openConfiguredDatabase();
try {
  const startedAt = Date.now();
  console.log(`Ingest pass over ${seedSources.length} sources into ${description}.`);
  const queue = createHostQueue({ gapMs: politeGapMs, clock: systemClock });
  const summary = await runPass({
    db: database.db,
    catalogue: seedSources,
    withdrawnSources,
    queue,
    robots: createRobotsCheck(queue),
    clock: systemClock,
    log: (line) => console.log(line),
  });
  const outcomes = Object.entries(summary.outcomes)
    .filter(([, count]) => count > 0)
    .map(([outcome, count]) => `${count} ${outcome.replaceAll("_", " ")}`)
    .join(", ");
  console.log(
    `Done in ${Math.round((Date.now() - startedAt) / 1000)} s: ${outcomes}. ` +
      `${summary.newArticles} new articles, ${summary.deletedArticles} deleted, ${retentionDays} days after their feed last listed them.`,
  );
  if (mostSourcesFail(summary)) {
    console.error(
      `More than half of the sources gave nothing, ${summary.failing.length} of ${summary.sources}: ${summary.failing.join(", ")}.`,
    );
    process.exitCode = 1;
  }
} finally {
  await database.close();
}
