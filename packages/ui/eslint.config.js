const base = require("@slowpaper/config/eslint/base");
const { hermes } = require("@slowpaper/config/eslint/hermes");
const packageBoundaries = require("@slowpaper/config/eslint/packageBoundaries");

module.exports = [...base, ...packageBoundaries, ...hermes];
