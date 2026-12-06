const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

const { restrictedImports, spikes } = require("./restrictedImports");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/**", "dist-budget/**", ".expo/**", "ios/**", "android/**", "coverage/**"],
  },
  {
    rules: {
      "no-restricted-imports": restrictedImports([spikes]),
    },
  },
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
]);
