import type { SharedInbox } from "./SharedInbox";

/** A browser has no share button. */
export const sharedInbox: SharedInbox = { isHere: () => false, files: () => [] };
