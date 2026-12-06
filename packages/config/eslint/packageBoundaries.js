const { appsAndServices, restrictedImports, spikes } = require("./restrictedImports");

/** For code in packages/: shared code may not reach into apps, services or spikes. */
module.exports = [
  {
    rules: {
      "no-restricted-imports": restrictedImports([spikes, appsAndServices]),
    },
  },
];
