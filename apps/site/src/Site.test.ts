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

  const terms = async (text: string) => (await buildWith({ ...drafts, "terms.html": text })).faults;
  const withBody = (html: string) => terms(`Now\n<h1>Terms</h1>\n<p>Be kind.</p>\n${html}`);

  const unfinished: [string, string, string[]][] = [
    ["an empty text", "", ["terms.html: [THIS PAGE HAS NO TEXT YET]"]],
    ["only a date line", "Now", ["terms.html: no title heading", "terms.html: no text under the title"]],
    ["only a title", "Now\n<h1>Terms</h1>", ["terms.html: no text under the title"]],
    ["no date line", "<h1>Terms</h1>\n<p>Be kind.</p>", ["terms.html: the first line isn't a date line"]],
    ["a gap without its end", "Now\n<h1>T</h1><p>[NAME</p>", ["terms.html: a square bracket without its pair"]],
    ["an empty gap", "Now\n<h1>T</h1><p>[] is it</p>", ["terms.html: []"]],
    [
      "a gap written as codes",
      "Now\n<h1>T</h1><p>&#91;NAME&rsqb;</p>",
      ["terms.html: a square bracket written as a code"],
    ],
    ["an empty title", "Now\n<h1> </h1><p>Be kind.</p>", ["terms.html: <h1> is empty"]],
  ];
  for (const [name, text, faults] of unfinished) {
    it(`refuses ${name}`, async () => assert.deepEqual(await terms(text), faults));
  }

  const refused: [string, string, string[]][] = [
    ["a script", "<script>1</script>", ["terms.html: <script> isn't allowed"]],
    ["a script in an attribute", '<p onclick="go()">a</p>', ['terms.html: onclick="go()" isn\'t allowed']],
    ["a style of its own", '<p style="color: red">a</p>', ['terms.html: style="color: red" isn\'t allowed']],
    ["a comment, which readers could open", "<!-- ask -->", ["terms.html: a comment"]],
    [
      "a picture from another host",
      '<img src="https://example.com/a.png" alt="a" />',
      ["terms.html: nothing at https://example.com/a.png"],
    ],
    [
      "a picture from another host without a scheme",
      "<img src=//example.com/a.png alt=a>",
      ["terms.html: nothing at //example.com/a.png"],
    ],
    [
      "a picture without a description",
      '<img src="/a.png" />',
      ["terms.html: a picture without alt", "terms.html: nothing at /a.png"],
    ],
    ["a picture without an address", '<img alt="A front page" />', ["terms.html: a picture without src"]],
    ["a stylesheet", '<link rel="stylesheet" href="/site.css" />', ["terms.html: <link> isn't allowed"]],
    ["a skipped heading level", "<h3>Small</h3>", ["terms.html: <h3> skips a heading level"]],
    ["a second title", "<h1>Again</h1>", ["terms.html: more than one title heading"]],
    ["a link to no page", "<a href='/licence'>l</a>", ["terms.html: nothing at /licence"]],
    ["a relative link", '<a href="privacy">p</a>', ["terms.html: nothing at privacy"]],
    ["a link to no part of a page", '<a href="/support#none">s</a>', ["terms.html: nothing at /support#none"]],
    ["a link that isn't secure", '<a href="http://example.com">e</a>', ["terms.html: nothing at http://example.com"]],
    ["a link that runs a script", '<a href="javascript:go()">j</a>', ["terms.html: nothing at javascript:go()"]],
  ];
  for (const [name, html, faults] of refused) {
    it(`refuses ${name}`, async () => assert.deepEqual(await withBody(html), faults));
  }

  it("allows links to a part of a page, to another site and to an email address", async () => {
    const links = '<a href="#end">a</a> <a href="https://example.com">b</a> <a href="mailto:a@example.com">c</a>';
    assert.deepEqual(await withBody(`<p>${links}</p>\n<h2 id="end">End</h2>`), []);
  });

  it("names a file that is no page and no picture, and leaves hidden files out", async () => {
    const { files, faults } = await buildWith({ ...drafts, "notes.txt": "private", ".DS_Store": "mac" });
    assert.deepEqual(faults, ["notes.txt: neither a page's text nor a picture that a page shows"]);
    assert.ok(!files.has(".DS_Store"));
  });
});

describe("the texts in content/", () => {
  it("lack only what Deniz still has to give", async () => {
    const { faults } = await buildSite([contentFolder], noFont);
    assert.deepEqual(faults, [
      "privacy.html: [THIS PAGE HAS NO TEXT YET]",
      "support.html: [THIS PAGE HAS NO TEXT YET]",
      "terms.html: [THIS PAGE HAS NO TEXT YET]",
    ]);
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
