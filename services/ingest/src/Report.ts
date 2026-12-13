import { buildFeedReport, renderFeedReport } from "./FeedReport.ts";
import { openConfiguredDatabase } from "./Environment.ts";
import { createHostQueue, politeGapMs, systemClock } from "./HostQueue.ts";
import { probeImageWidth } from "./ImageProbe.ts";

const { database, description } = await openConfiguredDatabase();
try {
  console.error(`Reading ${description}, and sampling image sizes where feeds leave them out.`);
  const queue = createHostQueue({ gapMs: politeGapMs, clock: systemClock });
  const report = await buildFeedReport({ db: database.db, queue, probe: probeImageWidth });
  process.stdout.write(renderFeedReport(report));
} finally {
  await database.close();
}
