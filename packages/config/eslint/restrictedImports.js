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

/**
 * The package's index brings its push code, which takes the bundle past 3 MiB (ADR 0002, condition 5), and its
 * handler shows notifications over the open app, with a sound (docs/specs/011-morning-notification.md, item 8).
 */
const notificationsWhole = [
  { name: "expo-notifications", message: "Import the one file you need from expo-notifications/build." },
  {
    name: "expo-notifications/build/NotificationsHandler",
    message: "It shows notifications over the open app, with a sound.",
  },
];

/**
 * The package's index brings its tabs, its experimental stack and its error screen, about 65 KB of the iOS bundle
 * (ADR 0002, condition 5).
 */
const routerWhole = [
  {
    name: "expo-router",
    message: "Import it from features/app-shell/Router, which takes only the parts the app uses.",
  },
];

/** no-restricted-imports keeps only its last configuration, so every config passes the full list. */
function restrictedImports(patterns, paths = []) {
  return ["error", { paths, patterns }];
}

module.exports = { analytics, apps, spikes, appsAndServices, notificationsWhole, restrictedImports, routerWhole };
