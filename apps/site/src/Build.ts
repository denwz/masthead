import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { buildSite, contentFolder } from "./Site.ts";

const output = path.join(import.meta.dirname, "../dist");
await rm(output, { recursive: true, force: true });

const { files, faults } = await buildSite([contentFolder]);
if (faults.length > 0) {
  console.error(`The site can't be published yet, so nothing was written:\n${faults.join("\n")}`);
  process.exitCode = 1;
} else {
  for (const [file, body] of files) {
    await mkdir(path.dirname(path.join(output, file)), { recursive: true });
    await writeFile(path.join(output, file), body);
  }
  console.log(`Wrote ${files.size} files to ${output}`);
}
