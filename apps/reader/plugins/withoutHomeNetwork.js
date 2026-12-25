const { withInfoPlist } = require("expo/config-plugins");

/** The builds readers get, by their name in eas.json. The others load the app's code from a computer in the home. */
const readersBuilds = ["testflight", "production"];

/**
 * Expo lets every app use plain http inside the home, to load code from a computer. Readers don't need that, and
 * without it iOS refuses a site that sends a request on to a device in their home, also for pictures, which the
 * picture library asks for by itself.
 */
module.exports = function withoutHomeNetwork(config) {
  if (!readersBuilds.includes(process.env.EAS_BUILD_PROFILE)) {
    return config;
  }
  return withInfoPlist(config, (modConfig) => {
    modConfig.modResults.NSAppTransportSecurity = { NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: false };
    return modConfig;
  });
};
module.exports.readersBuilds = readersBuilds;
