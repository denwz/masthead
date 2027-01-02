import type { SavedEditionStore } from "./SavedEdition";

export type { SavedEditionStore } from "./SavedEdition";

const databaseName = "slowpaper";
const editions = "editions";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(editions);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Opened for each use, so that a browser that clears the website's data doesn't leave the paper with a dead one. */
async function inEditions<T>(mode: IDBTransactionMode, ask: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(editions, mode);
      const request = ask(transaction.objectStore(editions));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

/** The web reader keeps each Paper's Edition in the browser's own database (docs/specs/025-the-paper-in-a-browser.md). */
export function savedEditionStore(paperId: string): SavedEditionStore {
  return {
    read: async () => {
      const saved: unknown = await inEditions("readonly", (store) => store.get(paperId));
      return typeof saved === "string" ? saved : null;
    },
    write: async (json) => {
      await inEditions("readwrite", (store) => store.put(json, paperId));
    },
  };
}

export function savedTextsStore(paperId: string): SavedEditionStore {
  return savedEditionStore(`${paperId}-texts`);
}

export function earlierEditionsStore(paperId: string): SavedEditionStore {
  return savedEditionStore(`${paperId}-earlier`);
}

export function feedMemoryStore(paperId: string): SavedEditionStore {
  return savedEditionStore(`${paperId}-feeds`);
}

export function siteListsStore(): SavedEditionStore {
  return savedEditionStore("site-lists");
}

/** The web reader never saved the Edition that is no longer printed. */
export function removeRetiredSavedEdition(): void {
  return undefined;
}
