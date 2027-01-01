import { noWholeStories } from "@slowpaper/core";

import { shownEdition } from "../edition/CurrentEdition";

/** Names a parked page in the app's own links. Its address can't stand there: the router decodes one twice. */
export function pageKey(url: string): string {
  return url.replace(/[^a-z\d]/gi, (sign) => `-${sign.charCodeAt(0).toString(16)}-`);
}

/** Sites whose pages open there: the newest list is the one the paper on screen brought. */
export function sitesWithoutWholeStories(): readonly string[] {
  return shownEdition()?.noWholeStories ?? noWholeStories;
}
