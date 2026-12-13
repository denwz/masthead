import globals from "globals";

import base from "@masthead/config/eslint/base.js";
import serviceBoundaries from "@masthead/config/eslint/serviceBoundaries.js";

export default [
  ...base,
  ...serviceBoundaries,
  { languageOptions: { globals: globals.node }, settings: { react: { version: "19.3" } } },
];
