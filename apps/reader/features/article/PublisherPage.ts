import * as WebBrowser from "expo-web-browser";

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

/** Closes the publisher's page if one is open; the browser refuses when none is. */
export async function closePublisherPage(): Promise<void> {
  if (openPages > 0) {
    await WebBrowser.dismissBrowser();
  }
}
