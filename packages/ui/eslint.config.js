const base = require("@slowpaper/config/eslint/base");
const packageBoundaries = require("@slowpaper/config/eslint/packageBoundaries");

module.exports = [...base, ...packageBoundaries];
