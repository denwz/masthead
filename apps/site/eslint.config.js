import globals from "globals";

import base from "@slowpaper/config/eslint/base.js";

export default [...base, { languageOptions: { globals: globals.node }, settings: { react: { version: "19.3" } } }];
