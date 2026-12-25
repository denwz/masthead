const { withXcodeProject } = require("expo/config-plugins");

/** Where a release build writes its source map, from apps/reader. eas.json keeps this file with each store build. */
const sourceMapPath = "ios/main.jsbundle.map";

/**
 * React Native's bundling script leaves Hermes debug info out of the app only when SOURCEMAP_FILE is set, and then
 * writes what a stack trace needs to that file. Xcode passes build settings to its scripts, so a setting is enough.
 */
module.exports = function withReleaseSourceMap(config) {
  return withXcodeProject(config, (modConfig) => {
    modConfig.modResults.updateBuildProperty("SOURCEMAP_FILE", `"$(PROJECT_DIR)/../${sourceMapPath}"`, "Release");
    return modConfig;
  });
};
module.exports.sourceMapPath = sourceMapPath;
