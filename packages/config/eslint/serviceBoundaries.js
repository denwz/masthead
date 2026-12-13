const { apps, restrictedImports, spikes } = require("./restrictedImports");

/** For code in services/: server code may not reach into apps or spikes. */
module.exports = [
  {
    rules: {
      "no-restricted-imports": restrictedImports([spikes, apps]),
    },
  },
];
