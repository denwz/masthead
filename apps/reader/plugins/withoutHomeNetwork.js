const { withInfoPlist } = require("expo/config-plugins");

/** The builds readers get, by their name in eas.json. The others load the app's code from a computer in the home. */
const readersBuilds = ["testflight", "production"];

/**
 * Expo lets every app use plain http inside the home, to load code from a computer. Readers don't need that.
 * Without it, iOS 17 and later refuse plain http to a bare number, also after a redirect and for pictures, which the
 * picture library asks for by itself. iOS 16 still allows it, and Apple doesn't say what happens to .local names:
 * there only iOS's own question to the reader is left.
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
