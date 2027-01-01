/* global __dirname */

const { copyFileSync, mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const { dayEdition, nightEdition } = require("../../../packages/ui/src/tokens/Tones.ts");
const { icons } = require("./manifest.json");

const own = ["manifest.json", "worker.js", "bridge.js", "park.html", "park.js", ...Object.values(icons)];

const inTones = ({ paper, ink }) => `:root { --paper: ${paper}; --ink: ${ink}; }\n`;

/**
 * Puts the button together in a folder that Chrome and Edge can load. It reads a page's title and summary as the
 * iPhone's share button does, with the same script, and its small window is printed in the app's own tones.
 */
module.exports = function buildButton(folder) {
  mkdirSync(folder, { recursive: true });
  own.forEach((file) => copyFileSync(join(__dirname, file), join(folder, file)));
  copyFileSync(join(__dirname, "../share-button/SharedPage.js"), join(folder, "SharedPage.js"));
  const tones = `${inTones(dayEdition)}@media (prefers-color-scheme: dark) { ${inTones(nightEdition)}}\n`;
  writeFileSync(join(folder, "tones.css"), tones);
};

if (require.main === module) {
  const folder = process.argv[2];
  if (folder === undefined) {
    throw new Error("Give the folder to put the button in");
  }
  module.exports(folder);
}
