const message =
  "Hermes, the engine that runs the app on iPhone and iPad, doesn't have it, and the app would stop there. Node and browsers do, so no test would show it.";

/**
 * What Node 24 has and Hermes 260318099.0.5 (React Native 0.88) lacks, from a list of all built-ins made in each of
 * them. Make it again when React Native is updated. A rule by name can't see everything: Hermes also lacks "with",
 * "toReversed" and "toSorted" of typed arrays such as Uint8Array, and "resize" of an ArrayBuffer.
 */
const lackingInHermes = {
  properties: [
    ...[
      "toSorted",
      "formatRange",
      "formatRangeToParts",
      "getFloat16",
      "setFloat16",
      "maxByteLength",
      "transfer",
      "transferToFixedLength",
      "unicodeSets",
    ].map((property) => ({ property, message })),
    ...Object.entries({
      Array: ["fromAsync"],
      Intl: [
        "DisplayNames",
        "DurationFormat",
        "ListFormat",
        "Locale",
        "PluralRules",
        "RelativeTimeFormat",
        "Segmenter",
        "supportedValuesOf",
      ],
      JSON: ["isRawJSON", "rawJSON"],
      Math: ["f16round"],
      RegExp: ["escape"],
      Symbol: ["asyncDispose", "dispose"],
    }).flatMap(([object, properties]) => properties.map((property) => ({ object, property, message }))),
  ],
  globals: [
    "AsyncDisposableStack",
    "Atomics",
    "DisposableStack",
    "Float16Array",
    "SharedArrayBuffer",
    "SuppressedError",
    "WebAssembly",
  ].map((name) => ({ name, message })),
};

/** Hermes writes every range of a Unicode class such as \p{L} into the app's code, for each pattern that names one. */
const largeInHermes = [
  {
    selector: "Literal[regex.pattern=/\\\\p\\{/i]",
    message:
      'A Unicode class in a literal adds about 5 KB to the app (ADR 0002, condition 5). Build the pattern once, outside the function: new RegExp(String.raw`\\p{L}`, "u").',
  },
];

/** For code in packages/ui and apps/reader; packages/core has the same list among its own rules. Tests run on Node. */
const hermes = [
  {
    rules: {
      "no-restricted-properties": ["error", ...lackingInHermes.properties],
      "no-restricted-globals": ["error", ...lackingInHermes.globals],
      "no-restricted-syntax": ["error", ...largeInHermes],
    },
  },
  {
    files: ["**/*.test.ts", "**/*.test.tsx"],
    rules: { "no-restricted-properties": "off", "no-restricted-globals": "off", "no-restricted-syntax": "off" },
  },
];

module.exports = { hermes, lackingInHermes, largeInHermes };
