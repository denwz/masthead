const globals = require("globals");

const base = require("./eslint/base");

/** Everything in this package runs in Node: config files and their tests. React isn't installed here. */
module.exports = [...base, { languageOptions: { globals: globals.node }, settings: { react: { version: "19.3" } } }];
