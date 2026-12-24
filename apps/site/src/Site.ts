import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { webFont } from "./Fonts.ts";
import { fileAt, gapsIn, noText, pages, renderPage } from "./Pages.ts";
import { stylesheet } from "./Styles.ts";

export const contentFolder = path.join(import.meta.dirname, "../content");

export type Site = {
  files: Map<string, string | Uint8Array>;
  /** Why this site may not be published: gaps in the text, and links or pictures that lead nowhere. */
  faults: string[];
};

async function readContent(folders: string[]): Promise<Map<string, Buffer>> {
  const content = new Map<string, Buffer>();
  for (const folder of folders) {
    for (const file of await readdir(folder)) content.set(file, await readFile(path.join(folder, file)));
  }
  return content;
}

const localAddresses = (html: string): string[] =>
  [...html.matchAll(/(?:href|src|srcset)="(\/[^"]*)"/g)].flatMap(([, address]) => address ?? []);

/** Builds the site from the texts and pictures in these folders. A file in a later folder replaces the same one in an earlier folder. */
export async function buildSite(folders: string[], readFont = webFont): Promise<Site> {
  const files: Site["files"] = new Map();
  const faults: string[] = [];

  const { css, fonts } = stylesheet(await readFile(path.join(import.meta.dirname, "site.css"), "utf8"));
  files.set("site.css", css);
  for (const font of fonts) files.set(`fonts/${font}.woff2`, await readFont(font));

  const content = await readContent(folders);
  for (const page of pages) {
    const text = content.get(page.file)?.toString("utf8") ?? `${noText}\n${noText}`;
    faults.push(...new Set(gapsIn(text).map((gap) => `${page.file}: ${gap}`)));
    files.set(page.file, renderPage(page, text));
    content.delete(page.file);
  }
  for (const [file, bytes] of content) files.set(file, bytes);

  for (const page of pages) {
    const missing = localAddresses(String(files.get(page.file))).filter((address) => !files.has(fileAt(address)));
    faults.push(...new Set(missing.map((address) => `${page.file}: nothing at ${address}`)));
  }
  return { files, faults };
}
