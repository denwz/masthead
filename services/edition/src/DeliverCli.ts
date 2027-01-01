import { openConfiguredDatabase } from "@slowpaper/db";

import { deliver } from "./Deliver.ts";
import { fallbackHour } from "./Schedule.ts";
import { configuredStorage, parseDeliverOptions } from "./Options.ts";
import { suggestedSites } from "./SuggestedSites.ts";
import { starterPapers, withdrawnSources } from "@slowpaper/core";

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
    withdrawnSources,
    siteLists: suggestedSites,
    clock: () => Date.now() + offset,
    ...(options.fallback ? { hour: fallbackHour(options.now) } : {}),
    log: (message, cause) => console.error(message, ...(cause === undefined ? [] : [cause])),
    note: (message) => console.log(message),
  });
  for (const { paperId } of report.failed) {
    console.error(`Missing: ${paperId} has no Edition for ${report.hour}Z.`);
  }
  for (const late of report.publishedLate) {
    console.error(
      `Late: ${late.paperId} for ${report.hour}Z was published ${late.minutesLate} minutes after its on-time mark.`,
    );
  }
  for (const { paperId, hours } of report.missed) {
    const span = hours.length === 1 ? `${hours[0]}Z` : `${hours.length} hours, ${hours[0]}Z to ${hours.at(-1)}Z`;
    console.error(`Missed: ${paperId} was never published for ${span}.`);
  }
  if (report.published.length === 0 && report.failed.length === 0 && report.pool === "unchanged") {
    console.log(`Everything for ${report.hour}Z was already published.`);
  }
  for (const what of report.textsFailed) {
    console.error(`Full texts: ${what} failed for ${report.hour}Z.`);
  }
  const troubles = [report.failed, report.publishedLate, report.missed, report.textsFailed].flat().length;
  const failedSteps = [report.shelf, report.pool, report.siteLists, report.withdrawal, report.removed].includes(
    "failed",
  );
  process.exitCode = troubles > 0 || failedSteps ? 1 : 0;
} finally {
  await database.close();
}
