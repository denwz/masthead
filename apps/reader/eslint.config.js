const appBoundaries = require("@slowpaper/config/eslint/appBoundaries");
const base = require("@slowpaper/config/eslint/base");
const styles = require("@slowpaper/config/eslint/styles");

module.exports = [...base, ...appBoundaries, ...styles];
