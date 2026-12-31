import { type PageToPark, park, parseSharedPage } from "@slowpaper/core";

import { type ParkedStore, parkedStore } from "./ParkedStore";
import { type SharedFile, type SharedInbox, sharedInbox } from "./SharedInbox";

type Log = (message: string, cause?: unknown) => void;

function pageIn(file: SharedFile): PageToPark {
  const parsed = parseSharedPage(JSON.parse(file.readSync()));
  if (!parsed.ok) {
    throw new Error(parsed.reason);
  }
  return parsed.page;
}

async function takeIn(store: ParkedStore, inbox: SharedInbox, log: Log): Promise<void> {
  const taken: { file: SharedFile; page: PageToPark }[] = [];
  for (const file of inbox.files()) {
    try {
      taken.push({ file, page: pageIn(file) });
    } catch (cause) {
      // Left where it is: a phone that couldn't read it now may later.
      log(`The shared page ${file.name} could not be read`, cause);
    }
  }
  if (taken.length === 0) {
    return;
  }
  await store.change((parked) => taken.reduce((all, { page }) => park(all, page), parked));
  taken.forEach(({ file }) => file.remove());
}

let taking: Promise<void> | null = null;

/**
 * Parks what was shared from other apps since the last time. The pages are in the store as soon as this returns, so
 * a paper that opens next prints them; their files go once they are saved. It doesn't throw.
 */
export function takeInShared(
  store: ParkedStore = parkedStore,
  inbox: SharedInbox = sharedInbox,
  log: Log = (message, cause) => console.error(message, cause),
): Promise<void> {
  taking ??= takeIn(store, inbox, log)
    .catch((cause: unknown) => log("Shared pages could not be parked", cause))
    .finally(() => {
      taking = null;
    });
  return taking;
}
