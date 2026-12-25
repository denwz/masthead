import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type FullText, parseFullTexts, printedStory } from "./FullText.ts";

const story: FullText = {
  blocks: [
    { kind: "paragraph", runs: [{ text: "The harbour wall " }, { text: "held", em: true }, { text: "." }] },
    { kind: "heading", runs: [{ text: "What comes next" }] },
    { kind: "item", marker: "1.", runs: [{ text: "Repairs", strong: true, url: "https://harbour.example/repairs" }] },
  ],
  picturesLeftOut: true,
  licence: { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
};

function withFirstRun(run: unknown): unknown {
  return { version: 1, texts: { "12": { ...story, blocks: [{ kind: "paragraph", runs: [run] }] } } };
}

describe("parseFullTexts", () => {
  it("reads back what the server wrote", () => {
    const file = { version: 1, texts: { "12": story } };
    assert.deepEqual(parseFullTexts(JSON.parse(JSON.stringify(file))), { ok: true, texts: file });
  });

  it("refuses another version, a block it can't print and an address it must not open", () => {
    const unusable: [unknown, RegExp][] = [
      [{ version: 2, texts: {} }, /version is not 1/],
      [{ version: 1, texts: { "12": { ...story, blocks: [{ kind: "table", runs: [] }] } } }, /table is not a block/],
      [
        { version: 1, texts: { "12": { ...story, blocks: [{ kind: "item", marker: 1, runs: [] }] } } },
        /marker is not text/,
      ],
      [withFirstRun({ text: "here", url: "javascript:alert(1)" }), /url is not an address/],
      [{ version: 1, texts: { "12": { ...story, licence: null } } }, /licence is not an object/],
    ];
    for (const [json, reason] of unusable) {
      const parsed = parseFullTexts(json);
      assert.match(parsed.ok ? "usable" : parsed.reason, reason);
    }
  });
});

describe("printedStory", () => {
  const title = "Harbour wall holds in the storm";

  it("leaves out a standfirst the text opens with, across runs and blocks, whole or cut short", () => {
    for (const standfirst of ["The harbour wall held.", "The harbour wall held.What comes […]", "The harbour wall…"]) {
      assert.deepEqual(printedStory({ title, standfirst }, story), { title, standfirst: null, blocks: story.blocks });
    }
  });

  it("leaves out a standfirst that starts a later paragraph, whatever its quotation marks and ending", () => {
    const blocks: FullText["blocks"] = [
      { kind: "heading", runs: [{ text: "From the archive" }] },
      { kind: "paragraph", runs: [{ text: "It was close." }] },
      { kind: "paragraph", runs: [{ text: "The harbour’s “old” wall held — for now." }] },
    ];
    const standfirst = 'The harbour\'s "old" wall held.';
    assert.deepEqual(printedStory({ title, standfirst }, { ...story, blocks }), { title, standfirst: null, blocks });
  });

  it("keeps a standfirst of its own, and prints none when the feed gave none", () => {
    const standfirst = "Six councils share the cost.";
    assert.equal(printedStory({ title, standfirst }, story).standfirst, standfirst);
    assert.equal(printedStory({ title, standfirst: null }, story).standfirst, null);
  });

  it("prints a headline that opens the text once, and whole when the feed cut it short", () => {
    const opened: FullText = { ...story, blocks: [{ kind: "heading", runs: [{ text: title }] }, ...story.blocks] };
    const standfirst = `${title} The harbour wall held.`;
    for (const given of [title, "Harbour wall holds…"]) {
      assert.deepEqual(printedStory({ title: given, standfirst }, opened), {
        title,
        standfirst: null,
        blocks: story.blocks,
      });
    }
  });

  it("leaves another heading, and a text without words, as they are", () => {
    const opened: FullText = { ...story, blocks: [{ kind: "heading", runs: [{ text: "Summary" }] }, ...story.blocks] };
    for (const given of [title, "Harbour wall holds…", "…"]) {
      const printed = printedStory({ title: given, standfirst: null }, opened);
      assert.deepEqual([printed.title, printed.blocks], [given, opened.blocks]);
    }
    assert.deepEqual(printedStory({ title, standfirst: null }, { ...story, blocks: [] }).blocks, []);
  });
});
