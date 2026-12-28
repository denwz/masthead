import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cappedSiteOf } from "./CappedSites.ts";

describe("cappedSiteOf", () => {
  it("knows a story of a capped publisher by where it opens", () => {
    assert.equal(cappedSiteOf("https://theconversation.com/a-story-1"), "theconversation.com");
    assert.equal(cappedSiteOf("https://news.theconversation.com/a-story-1"), "theconversation.com");
  });

  it("caps no other site, also not one that only mentions the publisher", () => {
    assert.equal(cappedSiteOf("https://nos.example/a-story"), undefined);
    assert.equal(cappedSiteOf("https://nos.example/about/theconversation.com"), undefined);
    assert.equal(cappedSiteOf("https://mytheconversation.com/a-story"), undefined);
  });
});
