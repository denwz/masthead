import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { canonicalUrl, cleanText, normaliseItem, type NormalisedArticle } from "./Normalise.ts";
import { parseFeedDocument, type FeedItem } from "./ParseFeed.ts";

const feedUrl = "https://courier.example/feed.xml";
const seenAt = new Date("2026-12-13T08:00:00Z");

function firstItem(name: string): FeedItem {
  const [item] = parseFeedDocument(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8")).items;
  assert.ok(item);
  return item;
}

function item(overrides: Partial<FeedItem>): FeedItem {
  return { title: "A headline", link: "https://courier.example/a", authors: [], images: [], ...overrides };
}

function normalised(overrides: Partial<FeedItem>): NormalisedArticle {
  const result = normaliseItem(item(overrides), { feedUrl, seenAt });
  assert.ok(result);
  return result;
}

describe("normaliseItem", () => {
  it("gives the same article for the RSS, Atom and JSON Feed fixtures", () => {
    const expected: NormalisedArticle = {
      guid: "courier-2026-0412",
      canonicalUrl: "https://courier.example/news/harbour-reopens",
      title: "Harbour reopens after storm repairs & dredging",
      standfirst:
        "Fishing boats returned to the inner harbour on Sunday, eight weeks after the October storm closed it to all traffic.",
      excerptTruncated: false,
      byline: "Ida Pell",
      imageUrl: "https://courier.example/images/harbour.jpg",
      imageWidth: null,
      publishedAt: new Date("2026-12-13T07:00:00Z"),
      publishedAtEstimated: false,
      fullTextWords: 19,
    };
    for (const name of ["rss.xml", "atom.xml", "feed.json"]) {
      assert.deepEqual(normaliseItem(firstItem(name), { feedUrl, seenAt }), expected, name);
    }
  });

  it("skips an item with no link or no title", () => {
    assert.equal(normaliseItem(item({ link: undefined }), { feedUrl, seenAt }), null);
    assert.equal(normaliseItem(item({ title: "  " }), { feedUrl, seenAt }), null);
  });

  it("uses the canonical URL as the guid when the feed gives none", () => {
    assert.equal(normalised({ link: "https://courier.example/a?utm_source=x" }).guid, "https://courier.example/a");
  });

  it("flags an excerpt the feed cut short and keeps it as given", () => {
    for (const ending of ["…", "...", "[…]", "[...]", "Read more", "Continue reading »"]) {
      const article = normalised({ summaryHtml: `<p>The council met on Tuesday ${ending}</p>` });
      assert.equal(article.excerptTruncated, true, ending);
      assert.equal(article.standfirst, `The council met on Tuesday ${ending}`);
    }
  });

  it("treats a description that is really the article as body text", () => {
    const paragraph = (words: number): string => Array.from({ length: words }, (_, index) => `word${index}`).join(" ");
    const article = normalised({ summaryHtml: `<p>${paragraph(30)}</p><p>${paragraph(100)}</p>` });
    assert.equal(article.standfirst, paragraph(30));
    assert.equal(article.fullTextWords, 130);
  });

  it("keeps the first image and its width", () => {
    const article = normalised({
      images: [
        { url: "https://courier.example/large.jpg", width: 1200 },
        { url: "https://courier.example/small.jpg", width: 320 },
      ],
    });
    assert.equal(article.imageUrl, "https://courier.example/large.jpg");
    assert.equal(article.imageWidth, 1200);
  });

  it("joins several bylines and drops email-only authors", () => {
    assert.equal(normalised({ authors: ["Ida Pell", "Ed Pike"] }).byline, "Ida Pell, Ed Pike");
    assert.equal(normalised({ authors: ["desk@courier.example"] }).byline, null);
  });

  it("falls back to when it was first seen, and says so, for a missing or impossible date", () => {
    for (const published of [undefined, "not a date", "2027-06-01T00:00:00Z"]) {
      const article = normalised({ published });
      assert.deepEqual(article.publishedAt, seenAt, String(published));
      assert.equal(article.publishedAtEstimated, true, String(published));
    }
  });
});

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
  });
});

describe("cleanText", () => {
  it("removes markup, decodes entities and collapses whitespace without shortening", () => {
    assert.equal(
      cleanText("<p>Fish &amp; chips</p>\n<script>track()</script><p>by the  sea&nbsp;front</p>"),
      "Fish & chips by the sea front",
    );
  });
});
