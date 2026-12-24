import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";

import { dayEdition, nightEdition } from "@slowpaper/ui/src/tokens/Tones.ts";

import { fileAt, pages } from "./Pages.ts";
import { buildSite, contentFolder, type Site } from "./Site.ts";

const drafts = {
  "privacy.html": "Last changed 1 January 2027\n<h1>Privacy policy</h1>\n<h2>Who we are</h2>\n<p>A publisher.</p>",
  "support.html":
    'Write to the editor\n<h1>Support</h1>\n<h2>Common questions</h2>\n<h3>Where is it?</h3>\n<p>See <a href="/privacy">privacy</a>.</p>',
  "terms.html": "Last changed 1 January 2027\n<h1>Terms of use</h1>\n<p>Be kind.</p>",
  "front-page-day.png": "day",
  "front-page-night.png": "night",
};

const folders: string[] = [];

async function folderWith(files: Record<string, string>): Promise<string> {
  const folder = await mkdtemp(path.join(tmpdir(), "slowpaper-site-"));
  folders.push(folder);
  for (const [name, text] of Object.entries(files)) await writeFile(path.join(folder, name), text);
  return folder;
}

const noFont = () => Promise.resolve(new Uint8Array());

const buildWith = async (files: Record<string, string>) => buildSite([contentFolder, await folderWith(files)], noFont);

after(async () => {
  for (const folder of folders) await rm(folder, { recursive: true });
});

describe("a complete site", () => {
  let site: Site;
  const html = (file: string) => String(site.files.get(file));

  before(async () => {
    site = await buildSite([contentFolder, await folderWith(drafts)]);
  });

  it("may be published", () => {
    assert.deepEqual(site.faults, []);
  });

  it("answers the four addresses, and has a page for any other", () => {
    for (const address of ["/", "/privacy", "/support", "/terms"]) assert.ok(site.files.has(fileAt(address)), address);
    assert.match(html("404.html"), /<a href="\/">/);
  });

  it("runs no script and loads nothing from another host", () => {
    for (const { file } of pages) {
      assert.doesNotMatch(html(file), /<script|<iframe|\son\w+=/i, file);
      const loaded = [...html(file).matchAll(/(?:src|srcset|<link[^>]*href)="([^"]+)"/g)].map(([, address]) => address);
      assert.ok(loaded.length > 0);
      for (const address of loaded) assert.match(String(address), /^\/(?!\/)/, file);
    }
    const css = String(site.files.get("site.css"));
    assert.doesNotMatch(css, /@import/);
    for (const [, address] of css.matchAll(/url\(([^)]+)\)/g)) assert.ok(site.files.has(String(address).slice(1)));
  });

  it("serves its own typefaces as WOFF2", () => {
    const fonts = [...site.files].filter(([file]) => file.startsWith("fonts/"));
    assert.ok(fonts.length > 0);
    for (const [file, font] of fonts) assert.equal(Buffer.from(font).toString("latin1", 0, 4), "wOF2", file);
  });

  it("gives every page one title heading and no skipped level", () => {
    for (const { file } of pages) {
      const levels = [...html(file).matchAll(/<h([1-6])/g)].map(([, level]) => Number(level));
      assert.equal(levels[0], 1, file);
      assert.equal(levels.filter((level) => level === 1).length, 1, file);
      levels.forEach((level, index) => assert.ok(level <= (levels[index - 1] ?? 0) + 1, file));
    }
  });

  it("defines every variable its stylesheet uses", () => {
    const css = String(site.files.get("site.css"));
    const defined = new Set([...css.matchAll(/(--[\w-]+):/g)].map(([, name]) => name));
    for (const [, name] of css.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(defined.has(name), name);
  });
});

describe("a site that isn't finished", () => {
  it("names each gap in a text", async () => {
    const { faults } = await buildWith({ ...drafts, "terms.html": "Last changed [DATE]\n<h1>Terms</h1><p>[NAME]</p>" });
    assert.deepEqual(faults, ["terms.html: [DATE]", "terms.html: [NAME]"]);
  });

  it("underlines a gap that holds a link", async () => {
    const support = 'Write to the editor\n<h1>Support</h1><p>[<a href="mailto:a@example.com">a@example.com</a>]</p>';
    const { files, faults } = await buildWith({ ...drafts, "support.html": support });
    assert.equal(faults.length, 1);
    assert.match(String(files.get("support.html")), /<mark>\[<a [^>]+>a@example\.com<\/a>\]<\/mark>/);
  });

  it("names a page without a text", async () => {
    const { "privacy.html": _, ...rest } = drafts;
    const { faults } = await buildSite(
      [await folderWith({ ...rest, "index.html": "a\nb", "404.html": "a\nb" })],
      noFont,
    );
    assert.deepEqual(faults, ["privacy.html: [THIS PAGE HAS NO TEXT YET]"]);
  });

  it("names a link or picture that leads nowhere", async () => {
    const { faults } = await buildWith({ ...drafts, "terms.html": 'Now\n<h1>T</h1><a href="/licence">l</a>' });
    assert.deepEqual(faults, ["terms.html: nothing at /licence"]);
  });
});

/** Contrast ratio as WCAG 2.2 defines it. */
function contrast(one: string, other: string): number {
  const luminance = (hex: string) => {
    const [red = 0, green = 0, blue = 0] = [1, 3, 5]
      .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
      .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [dark = 0, light = 0] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

describe("contrast", () => {
  for (const [name, edition] of Object.entries({ dayEdition, nightEdition })) {
    it(`meets WCAG AA for every text colour of the ${name}`, () => {
      for (const tone of ["ink", "muted", "accent"] as const) {
        assert.ok(contrast(edition[tone], edition.paper) >= 4.5, tone);
      }
    });
  }
});
