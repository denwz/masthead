import { hasButton } from "../feeds/SiteFetcher.web";
import type { SharedInbox } from "./SharedInbox";

const prefix = "slowpaper.shared.";

/** Where the Slowpaper button for Chrome and Edge leaves the pages it parked (button/bridge.js). */
export const sharedInbox: SharedInbox = {
  isHere: hasButton,
  files: () => {
    const storage = globalThis.localStorage;
    return Object.keys(storage)
      .filter((key) => key.startsWith(prefix))
      .sort()
      .map((name) => ({
        name,
        readSync: () => storage.getItem(name) ?? "",
        remove: () => storage.removeItem(name),
      }));
  },
};
