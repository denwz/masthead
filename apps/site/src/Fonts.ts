import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { compress } from "wawoff2";

import type { EditionFontName } from "@slowpaper/ui/src/fonts/EditionFonts.ts";

const families: Record<string, { folder: string; fallback: string }> = {
  LibreCaslonCondensed: { folder: "libre-caslon-condensed", fallback: "Georgia, serif" },
  STIXTwoText: { folder: "stix-two-text", fallback: "Georgia, serif" },
};

const fromUi = createRequire(import.meta.resolve("@slowpaper/ui/package.json"));

function familyOf(name: EditionFontName): { folder: string; fallback: string } {
  const family = families[name.slice(0, name.indexOf("_"))];
  if (!family) throw new Error(`apps/site/src/Fonts.ts doesn't know the typeface of ${name}.`);
  return family;
}

export function fontStack(name: EditionFontName): string {
  return `${name}, ${familyOf(name).fallback}`;
}

/** The app's own font file, compressed for the web without changing a glyph. */
export async function webFont(name: EditionFontName): Promise<Uint8Array> {
  const face = name.slice(name.indexOf("_") + 1);
  const file = fromUi.resolve(`@expo-google-fonts/${familyOf(name).folder}/${face}/${name}.ttf`);
  // compress returns a view of memory that its next call reuses, so keep a copy.
  return Uint8Array.from(await compress(await readFile(file)));
}
