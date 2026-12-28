const message =
  "Hermes, the engine that runs the app on iPhone and iPad, doesn't have it, and the app would stop there. Node and browsers do, so no test would show it.";

/**
 * What Node 24 has and Hermes 260318099.0.5 (React Native 0.88) lacks, found by looking for the name of every built-in
 * in the engine's library. Look again when React Native is updated.
 */
const lackingInHermes = [
  ...[
    "toSorted",
    "formatRange",
    "formatRangeToParts",
    "transferToFixedLength",
    "maxByteLength",
    "getFloat16",
    "setFloat16",
    "unicodeSets",
  ].map((property) => ({ property, message })),
  ...Object.entries({
    Array: ["fromAsync"],
    Intl: [
      "DisplayNames",
      "DurationFormat",
      "ListFormat",
      "PluralRules",
      "RelativeTimeFormat",
      "Segmenter",
      "supportedValuesOf",
    ],
    JSON: ["isRawJSON", "rawJSON"],
    Math: ["f16round"],
  }).flatMap(([object, properties]) => properties.map((property) => ({ object, property, message }))),
];

/** For code in packages/ui and apps/reader; packages/core has the same list among its own rules. Tests run on Node. */
const hermes = [
  { rules: { "no-restricted-properties": ["error", ...lackingInHermes] } },
  { files: ["**/*.test.ts", "**/*.test.tsx"], rules: { "no-restricted-properties": "off" } },
];

module.exports = { hermes, lackingInHermes };
