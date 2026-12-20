import { openConfiguredDatabase } from "@slowpaper/db";

import { deliver } from "./Deliver.ts";
import { configuredStorage, parseDeliverOptions } from "./Options.ts";
import { starterPapers } from "@slowpaper/core";

const options = parseDeliverOptions(process.argv.slice(2), Date.now());
if (!options.ok) {
  console.error(options.message);
  process.exit(1);
}
const configured = configuredStorage();
if (!configured.ok) {
  console.error(configured.message);
  process.exit(1);
}

// A run with --at keeps to that time throughout; a real run follows the clock.
const offset = options.now - Date.now();
const { database, description } = await openConfiguredDatabase();
try {
  console.log(`Delivering from ${description} to ${configured.storage.description}.`);
  const report = await deliver({
    db: database.db,
    storage: configured.storage,
    papers: starterPapers,
    clock: () => Date.now() + offset,
    log: (message, cause) => console.error(message, ...(cause === undefined ? [] : [cause])),
    note: (message) => console.log(message),
  });
  for (const late of report.late) {
    console.error(`Late: ${late.paperId} has no Edition for ${late.date}, and its delivery time has passed.`);
  }
  for (const late of report.publishedLate) {
    console.error(
      `Late: ${late.paperId} for ${late.date} was published ${late.minutesLate} minutes after its delivery time.`,
    );
  }
  if (report.published.length === 0 && report.failed.length === 0 && report.late.length === 0) {
    console.log("Nothing was due.");
  }
  const troubles = report.failed.length + report.late.length + report.publishedLate.length;
  process.exitCode = troubles > 0 || report.shelf === "failed" || report.pool === "failed" ? 1 : 0;
} finally {
  await database.close();
}
