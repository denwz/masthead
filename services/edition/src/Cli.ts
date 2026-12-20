import { openConfiguredDatabase } from "@slowpaper/db";

import { buildEditionBundle } from "./BuildBundle.ts";
import { folderStorage } from "./FolderStorage.ts";
import { editionsDir, parseEditionOptions } from "./Options.ts";
import { datedCacheControl, datedPath, latestCacheControl, latestPath } from "./Storage.ts";

const parsed = parseEditionOptions(process.argv.slice(2), Date.now());
if (!parsed.ok) {
  console.error(parsed.message);
  process.exit(1);
}

const { paper, cutoff } = parsed.options;
const storage = folderStorage(editionsDir);
const { database, description } = await openConfiguredDatabase();
try {
  console.log(`Building ${paper.name} from ${description}, cutoff ${new Date(cutoff).toISOString()}.`);
  const bundle = await buildEditionBundle(database.db, paper, cutoff);
  const json = `${JSON.stringify(bundle)}\n`;
  // A hand-made build for development replaces what is there; pnpm edition:deliver never does.
  const paths = [datedPath(paper.id, bundle.date), latestPath(paper.id)];
  await storage.put(paths[0] as string, json, { cacheControl: datedCacheControl, overwrite: true });
  await storage.put(paths[1] as string, json, { cacheControl: latestCacheControl, overwrite: true });
  const sources = Object.keys(bundle.sources).length;
  console.log(
    `Wrote ${bundle.edition.storyCount} stories from ${sources} sources to ${paths.join(" and ")} in ${storage.description}.`,
  );
} finally {
  await database.close();
}
