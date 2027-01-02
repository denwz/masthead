const { builtinModules } = require("node:module");

const { lackingInHermes, largeInHermes } = require("./hermes");
const { appsAndServices, restrictedImports, spikes } = require("./restrictedImports");

const purity =
  "packages/core is pure, so it runs the same on the server and in the app: no I/O, no clock, no randomness.";

/** Core is the base of the workspace: it imports no other workspace package, so none can carry engagement data in. */
const serverOnly = {
  group: [
    "@slowpaper/*",
    "**/packages/db/**",
    "drizzle-orm",
    "drizzle-orm/*",
    "postgres",
    "@electric-sql/*",
    "**/analytics/**",
    "*analytics*",
    "**/*analytics*",
    "posthog*",
    "node:*",
  ],
  message: `${purity} Edition assembly must never reach the database, analytics or another workspace package.`,
};

/** Exact names, not patterns: a pattern such as "path" would also catch a local ./path module. */
const builtins = builtinModules
  .filter((name) => !name.startsWith("_"))
  .map((name) => ({ name, message: `${purity} Node built-ins are not available in the app.` }));

/** For code in packages/core. Its tests, benchmark and lint config may use Node, but still not apps or services. */
module.exports = [
  {
    rules: {
      "no-restricted-imports": restrictedImports([spikes, appsAndServices, serverOnly], builtins),
      "no-restricted-globals": [
        "error",
        { name: "process", message: purity },
        { name: "Buffer", message: purity },
        ...lackingInHermes.globals,
      ],
      "no-restricted-properties": [
        "error",
        { object: "Date", property: "now", message: `${purity} Take the time as an argument.` },
        { object: "Math", property: "random", message: `${purity} Results must repeat exactly.` },
        ...lackingInHermes.properties,
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: `${purity} Take the time as an argument.`,
        },
        ...largeInHermes,
      ],
    },
  },
  {
    files: ["**/*.test.ts", "**/bench/**", "**/eslint.config.js"],
    rules: {
      "no-restricted-imports": restrictedImports([spikes, appsAndServices]),
      "no-restricted-globals": "off",
      "no-restricted-properties": "off",
      "no-restricted-syntax": "off",
    },
  },
];
