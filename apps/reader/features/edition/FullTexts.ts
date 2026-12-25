import {
  type Article,
  type EditionBundle,
  type FullText,
  type FullTexts,
  fullTextsVersion,
  parseFullTexts,
} from "@slowpaper/core";

import type { EditionDependencies } from "./OpenEdition";
import type { SavedEditionStore } from "./SavedEdition";

type KeptTexts = { textsPath: string; texts: FullTexts["texts"] };

type TextsDependencies = Pick<EditionDependencies, "textsStore" | "fetchTexts" | "log" | "note">;

let shown: KeptTexts | null = null;
/** The texts asked for last, so a late answer for an Edition no longer on screen doesn't take their place. */
let wanted: string | null = null;

/** A story's full text if it is in memory now. A story asks once, as it opens, so no text jumps in later. */
export function fullTextOf(article: Pick<Article, "id">): FullText | null {
  return shown?.texts[article.id] ?? null;
}

async function readKept(store: SavedEditionStore, log: EditionDependencies["log"]): Promise<KeptTexts | null> {
  try {
    const saved = await store.read();
    if (saved === null) {
      return null;
    }
    const json = JSON.parse(saved) as { textsPath: string };
    const parsed = parseFullTexts(json);
    if (parsed.ok) {
      return { textsPath: json.textsPath, texts: parsed.texts.texts };
    }
    log(`The saved full texts are unusable: ${parsed.reason}`);
  } catch (cause) {
    log("The saved full texts could not be read", cause);
  }
  return null;
}

/** Only the texts of the stories this Edition prints: the story pool's file has those of every other story too. */
function textsIn({ edition: { frontPage, sections } }: EditionBundle, { texts }: FullTexts): FullTexts["texts"] {
  const items = [...frontPage, ...sections.flatMap((section) => section.items)];
  return Object.fromEntries(
    items.flatMap(({ article: { id } }) => {
      const text = texts[id];
      return text === undefined ? [] : [[id, text]];
    }),
  );
}

/**
 * The full texts of an Edition's stories, from the phone or else fetched and saved beside it (spec 014, item 5).
 * Null when the Edition has none or they can't be had: its stories then open as they did before.
 */
export async function keepFullTexts(
  bundle: EditionBundle,
  { textsStore, fetchTexts, log, note }: TextsDependencies,
): Promise<KeptTexts | null> {
  const { textsPath } = bundle;
  if (textsPath === null) {
    return null;
  }
  const kept = await readKept(textsStore, log);
  if (kept?.textsPath === textsPath) {
    return kept;
  }
  const fetched = await fetchTexts(textsPath);
  if (fetched.kind !== "fetched") {
    // Expected offline, and for an older Edition, whose texts are deleted after a week or when a licence changes.
    note("The full texts could not be fetched", fetched.kind === "offline" ? fetched.cause : fetched.reason);
    return null;
  }
  const parsed = parseFullTexts(fetched.json);
  if (!parsed.ok) {
    log(`The full texts are unusable: ${parsed.reason}`);
    return null;
  }
  const texts = textsIn(bundle, parsed.texts);
  try {
    await textsStore.write(JSON.stringify({ version: fullTextsVersion, textsPath, texts }));
  } catch (cause) {
    log("The full texts could not be saved for offline reading", cause);
  }
  return { textsPath, texts };
}

/** Brings the full texts of the Edition on screen into memory, unless they are there already. */
export async function showFullTexts(bundle: EditionBundle, dependencies: TextsDependencies): Promise<void> {
  wanted = bundle.textsPath;
  if (bundle.textsPath !== null && bundle.textsPath !== shown?.textsPath) {
    const kept = await keepFullTexts(bundle, dependencies);
    if (kept !== null && kept.textsPath === wanted) {
      shown = kept;
    }
  }
}

/** The saved full texts into memory, for a story opened before the Edition was printed. */
export async function rememberSavedTexts(store: SavedEditionStore): Promise<void> {
  shown = (await readKept(store, console.error)) ?? shown;
}
