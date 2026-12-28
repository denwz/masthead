/** The words of About Slowpaper (docs/specs/012-launch-essentials.md, items 2 and 3). */

export const aboutSlowpaper = "About Slowpaper";
export const appName = "Slowpaper";
export const tagline = "A daily paper you edit yourself, with a last page.";

/** Where "Write to the editor" goes. It has to work before this page ships (denwz/masthead#47). */
export const supportAddress = "editor@slowpaper.app";
export const writeToTheEditor = {
  heading: "Write to the editor",
  line: "Tell us what’s wrong, or what you’d change.",
  note: "The email opens with the app and iOS versions filled in. You can delete them.\nPress and hold the address to copy it.",
  noMailApp: "This device has no mail app set up. Press and hold the address to copy it.",
};

/** The email, empty but for the versions at its end, where the reader can see and delete them. */
export function letterUrl(appVersion: string, iosVersion: string): string {
  const body = `\n\n\n${appName} ${appVersion}, iOS ${iosVersion}`;
  return `mailto:${supportAddress}?body=${encodeURIComponent(body)}`;
}

/** The pages of spec 013. */
export const privacyPolicy = { label: "Privacy policy", url: "https://slowpaper.app/privacy" };
export const termsOfUse = { label: "Terms of use", url: "https://slowpaper.app/terms" };
export const pageFailed = "That page didn’t open. Try again in a moment.";

export const typefaces = "Set in UnifrakturMaguntia, Newsreader, Source Serif and Libre Franklin.";
export const versionLine = (appVersion: string): string => `Version ${appVersion}`;

export const licencesWords = {
  title: "Open-source licences",
  line: "Slowpaper is made with the work of these projects.",
  failed: "The licences didn’t open. Close this page and try again.",
};
