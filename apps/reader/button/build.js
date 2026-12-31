/* global __dirname */

const { copyFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");

const own = ["manifest.json", "worker.js", "bridge.js", "park.html", "park.js"];

/**
 * Puts the button together in a folder that Chrome and Edge can load. It reads a page's title and summary as the
 * iPhone's share button does, with the same script.
 */
module.exports = function buildButton(folder) {
  mkdirSync(folder, { recursive: true });
  own.forEach((file) => copyFileSync(join(__dirname, file), join(folder, file)));
  copyFileSync(join(__dirname, "../share-button/SharedPage.js"), join(folder, "SharedPage.js"));
};

if (require.main === module) {
  const folder = process.argv[2];
  if (folder === undefined) {
    throw new Error("Give the folder to put the button in");
  }
  module.exports(folder);
}
