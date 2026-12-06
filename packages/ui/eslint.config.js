const base = require("@masthead/config/eslint/base");
const packageBoundaries = require("@masthead/config/eslint/packageBoundaries");

module.exports = [...base, ...packageBoundaries];
