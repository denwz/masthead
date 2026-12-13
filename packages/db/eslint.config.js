import globals from "globals";

import base from "@masthead/config/eslint/base.js";
import packageBoundaries from "@masthead/config/eslint/packageBoundaries.js";

export default [
  ...base,
  ...packageBoundaries,
  { ignores: ["migrations/**"] },
  { languageOptions: { globals: globals.node }, settings: { react: { version: "19.3" } } },
];
