import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { openConfiguredDatabase } from "@masthead/db";

import { buildEditionBundle } from "./BuildBundle.ts";
import { bundlePaths, parseEditionOptions } from "./Options.ts";

const parsed = parseEditionOptions(process.argv.slice(2), Date.now());
if (!parsed.ok) {
  console.error(parsed.message);
  process.exit(1);
}

const { paper, cutoff } = parsed.options;
const { database, description } = await openConfiguredDatabase();
try {
  console.log(`Building ${paper.name} from ${description}, cutoff ${new Date(cutoff).toISOString()}.`);
  const bundle = await buildEditionBundle(database.db, paper, cutoff);
  const json = `${JSON.stringify(bundle)}\n`;
  const paths = bundlePaths(paper.id, bundle.date);
  await mkdir(dirname(paths.dated), { recursive: true });
  await writeFile(paths.dated, json);
  await writeFile(paths.latest, json);
  const sources = Object.keys(bundle.sources).length;
  console.log(
    `Wrote ${bundle.edition.storyCount} stories from ${sources} sources to ${paths.dated} and ${paths.latest}.`,
  );
} finally {
  await database.close();
}
