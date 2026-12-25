import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { TextBlock } from "@slowpaper/core";

import { namesOtherTerms } from "./OtherTerms.ts";

const licence = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" };

function story(...paragraphs: string[]): TextBlock[] {
  return paragraphs.map((text) => ({ kind: "paragraph", runs: [{ text }] }));
}

function linking(url: string): TextBlock[] {
  return [{ kind: "paragraph", runs: [{ text: "this licence", url }] }];
}

const body = ["One.", "Two.", "Three.", "Four.", "Five.", "Six.", "Seven."];

describe("namesOtherTerms", () => {
  it("sees a story that appeared elsewhere first, or keeps its rights, in its first or last lines", () => {
    for (const line of [
      "This post was originally written by the Courier's editor and published at courier.example.",
      "First published in the Harbour Courier.",
      "Republished with permission.",
      "Cross-posted from the Courier.",
      "Excerpted from the Harbour Almanac.",
      "Used with permission.",
      "A version of this post appeared on courier.example.",
      "© 2026 The Harbour Courier",
      "Copyright 2026 The Harbour Courier. All rights reserved.",
    ]) {
      assert.equal(namesOtherTerms(story(line, ...body), licence), true, line);
      assert.equal(namesOtherTerms(story(...body, line), licence), true, line);
    }
  });

  it("sees a narrower licence anywhere, named or linked", () => {
    const named = "The comic is published under a Creative Commons Noncommercial license.";
    assert.equal(namesOtherTerms(story("One.", "Two.", named, "Four.", "Five.", "Six.", "Seven."), licence), true);
    assert.equal(namesOtherTerms(story("It is CC BY-NC 4.0."), licence), true);
    assert.equal(namesOtherTerms(linking("https://creativecommons.org/licenses/by-nd/4.0/deed.en"), licence), true);
  });

  it("lets a story name its own licence, or tell when a book first appeared", () => {
    assert.equal(namesOtherTerms(linking("https://creativecommons.org/licenses/by/4.0/deed.nl"), licence), false);
    assert.equal(namesOtherTerms(linking("https://creativecommons.org/about/"), licence), false);
    const history = "The novel, first published in 1851, sold slowly.";
    assert.equal(namesOtherTerms(story("One.", "Two.", history, "Four.", "Five.", "Six."), licence), false);
  });
});
