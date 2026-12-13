import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { FeedParseError, parseFeedDocument, type FeedItem } from "./ParseFeed.ts";

function fixture(name: string): string {
  return readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8");
}

const harbour: FeedItem = {
  guid: "courier-2026-0412",
  link: "https://courier.example/news/harbour-reopens?utm_source=rss&utm_medium=feed#comments",
  title: "Harbour reopens after storm repairs & dredging",
  summaryHtml:
    "<p>Fishing boats returned to the  inner harbour on Sunday, eight weeks after the October storm closed it to all traffic.</p>",
  contentHtml:
    "<p>Fishing boats returned to the inner harbour on Sunday.</p><p>The harbour master said the dredging finished two days early.</p>",
  authors: ["Ida Pell"],
  published: "2026-12-13T07:00:00.000Z",
  images: [{ url: "https://courier.example/images/harbour.jpg" }],
};

describe("parseFeedDocument", () => {
  for (const [name, format] of [
    ["rss.xml", "rss"],
    ["atom.xml", "atom"],
    ["feed.json", "json"],
  ] as const) {
    it(`reads the ${format} fixture into one item`, () => {
      const parsed = parseFeedDocument(fixture(name));
      assert.equal(parsed.format, format);
      assert.equal(parsed.items.length, 1);
      const [item] = parsed.items;
      assert.ok(item);
      assert.equal(item.guid, harbour.guid);
      assert.equal(item.link, harbour.link);
      assert.deepEqual(item.authors, harbour.authors);
      assert.deepEqual(item.images, harbour.images);
      assert.equal(new Date(item.published ?? "").toISOString(), harbour.published);
    });
  }

  it("takes an image from an RSS enclosure and ignores audio enclosures", () => {
    const xml = `<rss version="2.0"><channel><title>T</title><item><title>A</title><link>https://a.example/1</link>
      <enclosure url="https://a.example/talk.mp3" type="audio/mpeg" length="1"/>
      <enclosure url="https://a.example/photo.jpg" type="image/jpeg" length="1"/></item></channel></rss>`;
    assert.deepEqual(parseFeedDocument(xml).items[0]?.images, [{ url: "https://a.example/photo.jpg" }]);
  });

  it("keeps the width a media element gives", () => {
    const xml = `<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>T</title><item>
      <title>A</title><link>https://a.example/1</link>
      <media:thumbnail url="https://a.example/small.jpg" width="320"/>
      <media:content url="https://a.example/large.jpg" medium="image" width="1200"/></item></channel></rss>`;
    assert.deepEqual(parseFeedDocument(xml).items[0]?.images, [
      { url: "https://a.example/large.jpg", width: 1200 },
      { url: "https://a.example/small.jpg", width: 320 },
    ]);
  });

  it("reads the name from an RSS author given as an email address and a name", () => {
    const xml = `<rss version="2.0"><channel><title>T</title><item><title>A</title><link>https://a.example/1</link>
      <author>desk@a.example (Ed Pike)</author></item></channel></rss>`;
    assert.deepEqual(parseFeedDocument(xml).items[0]?.authors, ["Ed Pike"]);
  });

  it("rejects malformed XML", () => {
    assert.throws(() => parseFeedDocument("<rss><channel><item>"), FeedParseError);
  });

  it("rejects a document that is not a feed", () => {
    assert.throws(() => parseFeedDocument("<html><body>Not a feed</body></html>"), FeedParseError);
  });
});
