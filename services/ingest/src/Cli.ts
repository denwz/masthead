import { seedSources } from "../seed/Sources.ts";
import { openConfiguredDatabase } from "./Environment.ts";
import { createHostQueue, politeGapMs, systemClock } from "./HostQueue.ts";
import { runPass } from "./Pass.ts";
import { createRobotsCheck } from "./Robots.ts";

const { database, description } = await openConfiguredDatabase();
try {
  const startedAt = Date.now();
  console.log(`Ingest pass over ${seedSources.length} sources into ${description}.`);
  const queue = createHostQueue({ gapMs: politeGapMs, clock: systemClock });
  const summary = await runPass({
    db: database.db,
    catalogue: seedSources,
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
      `${summary.newArticles} new articles, ${summary.deletedArticles} older than 30 days deleted.`,
  );
} finally {
  await database.close();
}
