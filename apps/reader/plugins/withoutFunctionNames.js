const { chmodSync } = require("node:fs");
const path = require("node:path");

const { withXcodeProject } = require("expo/config-plugins");

/**
 * React Native's bundling script takes no extra Hermes switches, but it runs the compiler that HERMES_CLI_PATH names.
 * CocoaPods sets that in the target's xcconfig file, and a build setting on the target itself wins from it.
 * A build sent to Expo from Windows arrives without the right to run files, so the script gets it back here.
 */
module.exports = function withoutFunctionNames(config) {
  return withXcodeProject(config, (modConfig) => {
    const compiler = '"$(PROJECT_DIR)/../plugins/hermescWithoutNames.sh"';
    modConfig.modResults.updateBuildProperty("HERMES_CLI_PATH", compiler, "Release");
    chmodSync(path.join(__dirname, "hermescWithoutNames.sh"), 0o755);
    return modConfig;
  });
};
