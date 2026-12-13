import globals from "globals";

import base from "@masthead/config/eslint/base.js";
import coreBoundaries from "@masthead/config/eslint/coreBoundaries.js";

export default [
  ...base,
  ...coreBoundaries,
  { files: ["**/*.test.ts", "bench/**"], languageOptions: { globals: globals.node } },
  { settings: { react: { version: "19.3" } } },
];
