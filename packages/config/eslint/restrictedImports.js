const spikes = {
  group: ["**/spikes/**"],
  message: "spikes/ is throwaway code: copy what you need instead of importing it.",
};

const appsAndServices = {
  group: ["**/apps/**", "**/services/**", "@slowpaper/reader"],
  message: "Packages are shared building blocks and must not depend on apps or services.",
};

const apps = {
  group: ["**/apps/**", "@slowpaper/reader"],
  message: "Services run on the server and must not depend on apps.",
};

/** Edition assembly reads only the reader's own rules (tenet 1), so no analytics code may reach it. */
const analytics = {
  group: ["**/analytics/**", "*analytics*", "**/*analytics*", "posthog*"],
  message: "services/edition builds Editions from the reader's own rules: analytics code must never reach it.",
};

/** no-restricted-imports keeps only its last configuration, so every config passes the full list. */
function restrictedImports(patterns, paths = []) {
  return ["error", { paths, patterns }];
}

module.exports = { analytics, apps, spikes, appsAndServices, restrictedImports };
