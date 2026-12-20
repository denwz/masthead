import globals from "globals";

import base from "@slowpaper/config/eslint/base.js";
import coreBoundaries from "@slowpaper/config/eslint/coreBoundaries.js";

export default [
  ...base,
  ...coreBoundaries,
  { files: ["**/*.test.ts", "bench/**"], languageOptions: { globals: globals.node } },
  { settings: { react: { version: "19.3" } } },
];
