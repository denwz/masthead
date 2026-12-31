/* global __dirname */

const { createHash } = require("node:crypto");
const { copyFileSync, readdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join, relative, sep } = require("node:path");

/** Written by this script or by Expo for its own servers, and never asked for by the app. */
const notKept = new Set(["worker.js", "metadata.json"]);

function filesIn(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .filter((file) => !notKept.has(file))
    .sort();
}

/**
 * Makes an exported web build (expo export --platform web) open offline: adds the worker that keeps the build's own
 * files in the browser (docs/specs/025-the-paper-in-a-browser.md, item 1). The iPhone's build never sees it.
 */
module.exports = function makeOffline(folder) {
  const page = join(folder, "index.html");
  const html = readFileSync(page, "utf8");
  if (!html.includes("register.js")) {
    writeFileSync(page, html.replace("</body>", '<script src="/register.js" defer></script></body>'));
  }
  copyFileSync(join(__dirname, "register.js"), join(folder, "register.js"));
  const files = filesIn(folder);
  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(file).update(readFileSync(join(folder, file)));
  }
  const paths = files.map((file) => (file === "index.html" ? "/" : `/${file}`));
  const worker = readFileSync(join(__dirname, "worker.js"), "utf8")
    .replace('"FILES"', JSON.stringify(paths))
    .replace('"CACHE_NAME"', JSON.stringify(`slowpaper-${hash.digest("hex").slice(0, 16)}`));
  writeFileSync(join(folder, "worker.js"), worker);
  return paths;
};

if (require.main === module) {
  const folder = process.argv[2];
  if (folder === undefined) {
    throw new Error("Give the folder of the exported web build");
  }
  console.log(`${module.exports(folder).length} files are kept for offline reading`);
}
