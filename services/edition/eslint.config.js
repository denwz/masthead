import globals from "globals";

import base from "@masthead/config/eslint/base.js";
import editionBoundaries from "@masthead/config/eslint/editionBoundaries.js";

export default [
  ...base,
  ...editionBoundaries,
  { languageOptions: { globals: globals.node }, settings: { react: { version: "19.3" } } },
];
