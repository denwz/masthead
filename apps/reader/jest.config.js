const preset = require("jest-expo/jest-preset");

const scripts = "\\.[jt]sx?$";
const [babelJest, options] = preset.transform[scripts];

/**
 * The tests run with React Compiler, as the app does, and stop at a component it can't read. It would leave that one
 * out without a word, and the paper could be drawn again at every tap (docs/specs/006-article-view.md, item 4).
 */
module.exports = {
  preset: "jest-expo",
  testTimeout: 30000,
  transform: {
    [scripts]: [
      babelJest,
      {
        ...options,
        caller: { ...options.caller, supportsReactCompiler: true },
        presets: options.presets.map((name) => [name, { "react-compiler": { panicThreshold: "all_errors" } }]),
      },
    ],
  },
  transformIgnorePatterns: [
    "/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|@shopify/flash-list))",
    "/node_modules/@react-native/babel-preset/",
  ],
  setupFiles: ["@react-native-community/netinfo/jest/netinfo-mock.js"],
};
