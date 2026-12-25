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
      fullText: null,
    };
    for (const name of ["rss.xml", "atom.xml", "feed.json"]) {
      assert.deepEqual(normaliseItem(firstItem(name), { feedUrl, seenAt }), expected, name);
    }
  });

  it("gives a source without pictures none, wherever its feed has them, and says so under a whole story", () => {
    const licence = { name: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" };
    const picture = '<img src="https://courier.example/wall.jpg">';
    const pictured = item({
      images: [{ url: "https://courier.example/wall.jpg", width: 1024 }],
      contentHtml: `${picture}<p>The wall held.</p>`,
      summaryHtml: picture,
    });
    const context = { feedUrl, seenAt, terms: { licence, textIn: "content" as const } };
    const shown = normaliseItem(pictured, context);
    assert.equal(shown?.imageUrl, "https://courier.example/wall.jpg");
    assert.equal(shown.fullText?.picturesLeftOut, false);

    const without = normaliseItem(pictured, { ...context, withoutPictures: true });
    assert.deepEqual(without, {
      ...shown,
      imageUrl: null,
      imageWidth: null,
      fullText: { ...shown.fullText, picturesLeftOut: true },
    });
  });

  it("keeps an archive's records to their own words, and leaves out one that is codes and loose words", () => {
    const terms = {
      licence: { name: "CC0 1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
      textIn: "description" as const,
    };
    const filed =
      '<blockquote class="npf_indented"><p><a href="https://catalog.example/id/9">Record Group 9: Records of the ' +
      'Harbour</a><a href="https://catalog.example/id/10">Series: Photographs</a></p></blockquote>';
    const record = (title: string, words: string): NormalisedArticle | null => {
      const summaryHtml = `<h2><a href="https://catalog.example/id/1">The harbour wall, 1931</a></h2>${filed}${words}`;
      return normaliseItem(item({ title, summaryHtml }), { feedUrl, seenAt, terms, archiveRecords: true });
    };
    const caption = "<p>Three men stand on the wall at low tide.</p>";

    const kept = record("The harbour wall, 1931", caption);
    assert.equal(kept?.standfirst, "Three men stand on the wall at low tide.");
    assert.deepEqual(
      kept.fullText?.blocks.map((block) => block.kind),
      ["heading", "quote", "paragraph"],
    );
    assert.equal(
      record("The harbour…", caption)?.standfirst,
      "The harbour wall, 1931 Three men stand on the wall at low tide.",
    );
    assert.equal(record("The harbour wall, 1931", "<p>3-1816</p><p>Harbour</p><p>the</p><p>A388</p>"), null);
  });

  it("takes no text that stops before its end, and keeps the story", () => {
    const licence = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" };
    const context = { feedUrl, seenAt, terms: { licence, textIn: "description" as const } };
    const article = normaliseItem(item({ summaryHtml: "<p>The jury heard that the wall,</p>" }), context);
    assert.ok(article);
    assert.equal(article.fullText, null);
  });

  it("takes the whole text from the part of the feed that has it, and says when its pictures are left out", () => {
    const licence = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" };
    const lead = '<img src="https://courier.example/wall-1024x683.jpg">';
    const summaryHtml = "<p>In short.</p>";
    function textOf(overrides: Partial<FeedItem>, textIn: "content" | "description" = "content") {
      return normaliseItem(item(overrides), { feedUrl, seenAt, terms: { licence, textIn } })?.fullText;
    }
    const blocks = [{ kind: "paragraph", runs: [{ text: "The wall held." }] }];
    const images = [{ url: "https://courier.example/wall.jpg?w=300" }];

    const contentHtml = `${lead}<p>The wall held.</p>`;
    assert.deepEqual(textOf({ contentHtml, summaryHtml, images }), { blocks, picturesLeftOut: false, licence });
    const twoPictures = `${contentHtml}<img src="https://courier.example/quay.jpg">`;
    assert.equal(textOf({ contentHtml: twoPictures, summaryHtml, images })?.picturesLeftOut, true);
    const insecure = `<p>The wall held.</p><img src="http://courier.example/quay.jpg">`;
    assert.equal(textOf({ contentHtml: insecure })?.picturesLeftOut, true);
    assert.deepEqual(textOf({ contentHtml, summaryHtml }, "description")?.blocks, [
      { kind: "paragraph", runs: [{ text: "In short." }] },
    ]);
    assert.equal(textOf({ summaryHtml }), null);
  });

  it("takes no text that its source's licence doesn't cover: another's, or by an author named so", () => {
    const licence = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" };
    function textOf(overrides: Partial<FeedItem>) {
      const terms = { licence, textIn: "content", notBy: /\bguest\b/i } as const;
      return normaliseItem(item({ contentHtml: "<p>The wall held.</p>", ...overrides }), { feedUrl, seenAt, terms })
        ?.fullText;
    }
    assert.notEqual(textOf({ authors: ["Ada Bakker"] }), null);
    assert.equal(textOf({ authors: ["Ada Bakker", "Guest Author"] }), null);
    assert.equal(textOf({ contentHtml: "<p>First published in the Harbour Courier.</p><p>It held.</p>" }), null);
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

  it("falls back to the first image in the content, then the description, when the feed has no media tags", () => {
    const fromContent = normalised({
      contentHtml:
        '<p>Text</p><img src="/images/boats.jpg?w=1200&amp;q=80" width="1200" height="800"><img src="/b.jpg">',
      summaryHtml: '<img src="https://courier.example/summary.jpg">',
    });
    assert.equal(fromContent.imageUrl, "https://courier.example/images/boats.jpg?w=1200&q=80");
    assert.equal(fromContent.imageWidth, 1200);

    const fromSummary = normalised({ summaryHtml: "<p><IMG alt='Boats' SRC='https://courier.example/boats.jpg'></p>" });
    assert.equal(fromSummary.imageUrl, "https://courier.example/boats.jpg");
    assert.equal(fromSummary.imageWidth, null);
  });

  it("prefers the feed's media tags to an image in the HTML", () => {
    const article = normalised({
      images: [{ url: "https://courier.example/media.jpg" }],
      contentHtml: '<img src="https://courier.example/inline.jpg">',
    });
    assert.equal(article.imageUrl, "https://courier.example/media.jpg");
  });

  it("skips tracking pixels, icons and inline data in the HTML", () => {
    const article = normalised({
      contentHtml: [
        '<img src="https://counter.courier.example/pixel.gif" width="1" height="1">',
        '<img src="https://courier.example/emoji.png" width="72" height="72">',
        '<img src="data:image/png;base64,iVBORw0KGgo=">',
        '<img src="https://courier.example/photo.jpg" width="900">',
      ].join(""),
    });
    assert.equal(article.imageUrl, "https://courier.example/photo.jpg");
    assert.equal(article.imageWidth, 900);
    assert.equal(
      normalised({ contentHtml: '<img src="https://c.example/p.gif" width="1" height="1">' }).imageUrl,
      null,
    );
  });

  it("passes over pictures without https, which iOS does not load", () => {
    const article = normalised({
      images: [{ url: "http://courier.example/a.jpg", width: 1200 }, { url: "https://courier.example/b.jpg" }],
    });
    assert.equal(article.imageUrl, "https://courier.example/b.jpg");
    assert.equal(article.imageWidth, null);
    assert.equal(normalised({ images: [{ url: "http://courier.example/a.jpg" }] }).imageUrl, null);
  });

  it("keeps a width the database can hold, and drops one that is no width", () => {
    const widthOf = (width: number): number | null =>
      normalised({ images: [{ url: "https://courier.example/a.jpg", width }] }).imageWidth;
    assert.equal(widthOf(1200), 1200);
    assert.equal(widthOf(640.4), 640);
    for (const width of [0, -5, 99_999_999_999, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.equal(widthOf(width), null, String(width));
    }
  });

  it("drops the NUL character, which Postgres cannot store", () => {
    const article = normalised({
      guid: "cour\u0000ier",
      title: "Har\u0000bour reopens",
      summaryHtml: "Boats\u0000 return",
      authors: ["Ida\u0000 Pell"],
    });
    assert.deepEqual(
      [article.guid, article.title, article.standfirst, article.byline],
      ["courier", "Harbour reopens", "Boats return", "Ida Pell"],
    );
  });

  it('does not take a writer\'s own "read more" for a cut-off mark', () => {
    const article = normalised({ summaryHtml: "<p>The council wants every child in the city to read more.</p>" });
    assert.equal(article.excerptTruncated, false);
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

  it("adds no space where the publisher only formatted a word", () => {
    for (const [html, text] of [
      ["The <em>Harbour</em>, reopened", "The Harbour, reopened"],
      ["<b>W</b>hat now?", "What now?"],
      ["A new species of <I class='x'>Homo</I>: what it means", "A new species of Homo: what it means"],
      ["‘<a href='https://courier.example'>Quoted</a>’ words", "‘Quoted’ words"],
      ["CO<sub>2</sub> levels, to<wbr>day<!-- note -->’s", "CO2 levels, today’s"],
    ] as const) {
      assert.equal(cleanText(html), text);
    }
  });

  it("still parts words that the markup sets on different lines", () => {
    assert.equal(
      cleanText("One<br>two<br/>three<p>four</p><ul><li>five</li><li>six</li></ul>"),
      "One two three four five six",
    );
    assert.equal(cleanText('Before<img src="https://courier.example/a.jpg">after'), "Before after");
  });

  it("keeps signs that only look like markup", () => {
    assert.equal(cleanText("if a < b then c > d"), "if a < b then c > d");
    assert.equal(cleanText("We &lt;3 the sea, <5 miles away>"), "We <3 the sea, <5 miles away>");
  });
});
