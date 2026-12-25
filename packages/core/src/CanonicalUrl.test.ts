import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { canonicalUrl } from "./CanonicalUrl.ts";

const feedUrl = "https://courier.example/feed.xml";

describe("canonicalUrl", () => {
  it("drops tracking parameters and the fragment and keeps the rest", () => {
    assert.equal(
      canonicalUrl(
        "https://Courier.example/news/a?id=5&utm_source=rss&fbclid=1&gclid=2&mc_cid=3&mc_eid=4#top",
        feedUrl,
      ),
      "https://courier.example/news/a?id=5",
    );
  });

  it("resolves a relative link against the feed", () => {
    assert.equal(canonicalUrl("/news/b", feedUrl), "https://courier.example/news/b");
  });

  it("refuses links that are not web pages", () => {
    assert.equal(canonicalUrl("mailto:desk@courier.example", feedUrl), null);
    assert.equal(canonicalUrl("javascript:void(0)", feedUrl), null);
    assert.equal(canonicalUrl("https://", feedUrl), null);
  });
});
