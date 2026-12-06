const spikes = {
  group: ["**/spikes/**"],
  message: "spikes/ is throwaway code: copy what you need instead of importing it.",
};

const appsAndServices = {
  group: ["**/apps/**", "**/services/**", "@masthead/reader"],
  message: "Packages are shared building blocks and must not depend on apps or services.",
};

/** no-restricted-imports keeps only its last configuration, so every config passes the full list. */
function restrictedImports(patterns) {
  return ["error", { patterns }];
}

module.exports = { spikes, appsAndServices, restrictedImports };
