const { notificationsWhole, restrictedImports, routerWhole, spikes } = require("./restrictedImports");

/** For code in apps/: no spikes, and no more of a package than the app can carry. */
module.exports = [
  {
    rules: {
      "no-restricted-imports": restrictedImports([spikes], [...notificationsWhole, ...routerWhole]),
    },
  },
];
