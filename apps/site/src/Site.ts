import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { faultsOf } from "./Faults.ts";
import { webFont } from "./Fonts.ts";
import { noText, pages, renderPage } from "./Pages.ts";
import { stylesheet } from "./Styles.ts";

export const contentFolder = path.join(import.meta.dirname, "../content");

/**
 * Cloudflare Pages sends the headers in this file with every page. This one stops Cloudflare from adding its own, which
 * asks browsers to report failed page loads to a.nel.cloudflare.com, and makes a browser forget one it already has.
 */
const headers = `/*
  NEL: {"max_age":0}
`;

export type Site = {
  files: Map<string, string | Uint8Array>;
  /** Why this site may not be published: unfinished text, and anything a page may not hold. */
  faults: string[];
};

async function readContent(folders: string[]): Promise<Map<string, Buffer>> {
  const content = new Map<string, Buffer>();
  for (const folder of folders) {
    const visible = (await readdir(folder)).filter((file) => !file.startsWith("."));
    for (const file of visible) content.set(file, await readFile(path.join(folder, file)));
  }
  return content;
}

/** Builds the site from the texts and pictures in these folders. A file in a later folder replaces the same one in an earlier folder. */
export async function buildSite(folders: string[], readFont = webFont): Promise<Site> {
  const files: Site["files"] = new Map();

  const { css, fonts } = stylesheet(await readFile(path.join(import.meta.dirname, "site.css"), "utf8"));
  files.set("site.css", css);
  files.set("_headers", headers);
  for (const font of fonts) files.set(`fonts/${font}.woff2`, await readFont(font));

  const content = await readContent(folders);
  const texts = new Map<string, string>();
  for (const page of pages) {
    const text = content.get(page.file)?.toString("utf8").trim() || noText;
    texts.set(page.file, text);
    files.set(page.file, renderPage(page, text));
    content.delete(page.file);
  }
  for (const [file, bytes] of content) files.set(file, bytes);
  return { files, faults: faultsOf(files, texts, [...content.keys()]) };
}
