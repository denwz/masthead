import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { withShortSummary } from "./SuggestedSites.ts";
import { article } from "./testing/Builders.ts";

const sentence = `${"The river rose again overnight ".repeat(3).trim()}.`;

describe("withShortSummary", () => {
  it("ends the summary at the last whole sentence within the limit", () => {
    const long = article({
      id: "a",
      standfirst: `${sentence} ${sentence} ${sentence} ${sentence}`,
      excerptTruncated: true,
    });
    const short = withShortSummary(long);
    assert.equal(short.standfirst, `${sentence} ${sentence} ${sentence}`);
    assert.equal(short.excerptTruncated, false);
  });

  it("leaves out the sentence that the feed cut short, and the mark it left", () => {
    const cut = (standfirst: string): string | null =>
      withShortSummary(article({ id: "a", standfirst, excerptTruncated: true })).standfirst;
    for (const mark of ["…", " […]", "... Read more"]) {
      assert.equal(cut(`${sentence} Then the captain said that the${mark}`), sentence);
    }
    assert.equal(cut(`${sentence} […]`), sentence);
    assert.equal(cut("The captain said that the…"), null);
  });

  it("prints no summary when the first sentence is too long", () => {
    assert.equal(withShortSummary(article({ id: "a", standfirst: `${"word ".repeat(80)}ends.` })).standfirst, null);
  });

  it("leaves a story without a summary, and a capped publisher's, as they are", () => {
    const bare = article({ id: "a" });
    assert.equal(withShortSummary(bare), bare);
    for (const site of ["theconversation.com", "bianet.org", "www.evrensel.net"]) {
      const capped = article({ id: "b", canonicalUrl: `https://${site}/b`, standfirst: `${sentence} `.repeat(6) });
      assert.equal(withShortSummary(capped), capped);
    }
  });
});
