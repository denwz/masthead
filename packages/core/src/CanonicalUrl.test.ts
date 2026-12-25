import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { canonicalUrl, longestAddress } from "./CanonicalUrl.ts";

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

  it("writes what it keeps of the parameters as they were", () => {
    assert.equal(
      canonicalUrl("https://courier.example/a?q=x%20y&utm_medium=feed&q=é&empty=&utm_source=rss", feedUrl),
      "https://courier.example/a?q=x+y&q=%C3%A9&empty=",
    );
    assert.equal(canonicalUrl("https://courier.example/a?utm_source=rss", feedUrl), "https://courier.example/a");
  });

  it("refuses an address longer than any page has, before reading it", () => {
    const address = "https://courier.example/";
    assert.notEqual(canonicalUrl(address + "a".repeat(longestAddress - address.length), feedUrl), null);
    assert.equal(canonicalUrl(address + "a".repeat(longestAddress - address.length + 1), feedUrl), null);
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
