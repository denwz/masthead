const spikes = {
  group: ["**/spikes/**"],
  message: "spikes/ is throwaway code: copy what you need instead of importing it.",
};

const appsAndServices = {
  group: ["**/apps/**", "**/services/**", "@masthead/reader"],
  message: "Packages are shared building blocks and must not depend on apps or services.",
};

const apps = {
  group: ["**/apps/**", "@masthead/reader"],
  message: "Services run on the server and must not depend on apps.",
};

/** no-restricted-imports keeps only its last configuration, so every config passes the full list. */
function restrictedImports(patterns, paths = []) {
  return ["error", { paths, patterns }];
}

module.exports = { apps, spikes, appsAndServices, restrictedImports };
