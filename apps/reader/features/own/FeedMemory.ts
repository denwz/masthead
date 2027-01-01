import { declinedSites, type SeenStories } from "@slowpaper/core";

import type { SavedEditionStore } from "../edition/SavedEdition";

/** What the phone remembers about the reader's feeds from one paper to the next (spec 017, items 6 and 10). */
export type FeedMemory = {
  seen: SeenStories;
  declinedSites: readonly string[];
  /** The delivery, or the cutoff of the pool, they were last asked for, whether or not that paper could be printed. */
  askedFor: number | null;
};

type Note = (message: string, cause?: unknown) => void;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSeen(value: unknown): value is SeenStories {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (stories) => isRecord(stories) && Object.values(stories).every((firstSeenAt) => typeof firstSeenAt === "number"),
    )
  );
}

/**
 * What is remembered. A memory that can't be read counts as none: at worst stories of the last three days are new
 * again, and those the last papers printed still stay out.
 */
export async function readFeedMemory(store: SavedEditionStore, note: Note): Promise<FeedMemory> {
  try {
    const text = await store.read();
    if (text !== null) {
      const memory: unknown = JSON.parse(text);
      if (
        isRecord(memory) &&
        isSeen(memory.seen) &&
        Array.isArray(memory.declinedSites) &&
        memory.declinedSites.every((site) => typeof site === "string") &&
        (memory.askedFor === null || typeof memory.askedFor === "number")
      ) {
        return { seen: memory.seen, declinedSites: memory.declinedSites, askedFor: memory.askedFor };
      }
      throw new Error("It is not what the phone wrote");
    }
  } catch (cause) {
    note("What your own sources listed before could not be read, and doesn't count", cause);
  }
  return { seen: {}, declinedSites, askedFor: null };
}

export async function keepFeedMemory(store: SavedEditionStore, memory: FeedMemory, note: Note): Promise<void> {
  try {
    await store.write(JSON.stringify(memory));
  } catch (cause) {
    note("What your own sources listed today could not be kept", cause);
  }
}
