import type { Palette } from "@slowpaper/ui";
import * as WebBrowser from "expo-web-browser";

import { deviceHasNetwork } from "../app-shell/Network";

/** Counted, because a second tap on the link is answered at once while the first tap's page stays open. */
let openPages = 0;

/** The publisher's page in the in-app browser, until the reader closes it. */
export async function showPublisherPage(url: string, options: WebBrowser.WebBrowserOpenOptions): Promise<void> {
  openPages += 1;
  try {
    await WebBrowser.openBrowserAsync(url, options);
  } finally {
    openPages -= 1;
  }
}

/** Opens a page when there is a network for it, and says what came of it. It doesn't throw. */
export async function visitPage(
  url: string,
  { readerMode, palette }: { readerMode: boolean; palette: Palette },
): Promise<"opened" | "offline" | "failed"> {
  if (!(await deviceHasNetwork())) {
    return "offline";
  }
  try {
    await showPublisherPage(url, {
      readerMode,
      controlsColor: palette.accent,
      toolbarColor: palette.paper,
      dismissButtonStyle: "close",
    });
    return "opened";
  } catch (cause) {
    console.error(`The page did not open: ${url}`, cause);
    return "failed";
  }
}

/** Closes the publisher's page if one is open; the browser refuses when none is. */
export async function closePublisherPage(): Promise<void> {
  if (openPages > 0) {
    await WebBrowser.dismissBrowser();
  }
}
