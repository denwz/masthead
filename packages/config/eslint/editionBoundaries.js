const { analytics, apps, restrictedImports, spikes } = require("./restrictedImports");

/** For code in services/edition: like every service it stays out of apps and spikes, and analytics stays out of it. */
module.exports = [
  {
    rules: {
      "no-restricted-imports": restrictedImports([spikes, apps, analytics]),
    },
  },
];
