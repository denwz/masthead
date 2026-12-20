import globals from "globals";

import base from "@slowpaper/config/eslint/base.js";
import serviceBoundaries from "@slowpaper/config/eslint/serviceBoundaries.js";

export default [
  ...base,
  ...serviceBoundaries,
  { languageOptions: { globals: globals.node }, settings: { react: { version: "19.3" } } },
];
