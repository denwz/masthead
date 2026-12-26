import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  feedArticles,
  feedSourceId,
  type FeedStory,
  seenByReader,
  type SeenStories,
  silenceOf,
  withFeedArticles,
} from "./ReaderFeeds.ts";
import { article, hour, start, story } from "./testing/Builders.ts";

const day = 24 * hour;
const nos = feedSourceId("https://feeds.nos.example/nieuws");
const letter = feedSourceId("https://letter.example/rss/ai");

function feedStory(slug: string, publishedAt: number | null): FeedStory {
  return {
    canonicalUrl: `https://news.example/${slug}`,
    title: `Headline ${slug}`,
    standfirst: null,
    excerptTruncated: false,
    byline: null,
    imageUrl: null,
    imageWidth: null,
    publishedAt,
  };
}

function urls(articles: readonly { canonicalUrl: string }[]): string[] {
  return articles.map((entry) => entry.canonicalUrl.replace("https://news.example/", ""));
}

describe("feedArticles", () => {
  it("counts a story as first seen in the first Edition its feed listed it for, whatever its date says", () => {
    const issue = feedStory("issue", start - 11 * hour);
    const first = feedArticles(new Map([[letter, [issue]]]), {}, start);
    assert.deepEqual(first.articles, [
      { ...issue, id: first.articles[0]?.id, sourceId: letter, firstSeenAt: start, publishedAt: start - 11 * hour },
    ]);
    const second = feedArticles(new Map([[letter, [feedStory("next", start + hour), issue]]]), first.seen, start + day);
    assert.deepEqual(
      second.articles.map((entry) => entry.firstSeenAt),
      [start + day, start],
    );
  });

  it("gives each story an id that is the same every day, differs per feed and fits in an address", () => {
    const stories = [feedStory("a", start), feedStory("b", start)];
    const both = new Map([
      [nos, stories],
      [letter, stories],
    ]);
    const ids = feedArticles(both, {}, start).articles.map((entry) => entry.id);
    assert.equal(new Set(ids).size, 4);
    assert.ok(ids.every((id) => /^own-[\da-f]+-[\da-f]+$/.test(id)));
    assert.deepEqual(
      feedArticles(both, {}, start + day).articles.map((entry) => entry.id),
      ids,
    );
  });

  it("leaves out stories over three days old", () => {
    const stories = [
      feedStory("new", start),
      feedStory("edge", start - 3 * day),
      feedStory("old", start - 3 * day - 1),
    ];
    assert.deepEqual(urls(feedArticles(new Map([[nos, stories]]), {}, start).articles), ["new", "edge"]);
  });

  it("dates a story without a date when the phone first saw it, in the feed's order, until it is three days old", () => {
    const stories = [feedStory("top", null), feedStory("second", null)];
    const first = feedArticles(new Map([[nos, stories]]), {}, start);
    assert.deepEqual(
      first.articles.map((entry) => entry.publishedAt),
      [start, start - 1],
    );
    const later = feedArticles(new Map([[nos, stories]]), first.seen, start + 3 * day + 1);
    assert.deepEqual(later.articles, []);
    // It is still on the feed's list, so it is not new again the day after.
    assert.deepEqual(feedArticles(new Map([[nos, stories]]), later.seen, start + 4 * day).articles, []);
  });

  it("remembers what a feed that didn't answer listed before, and a story that left its feed for three days", () => {
    const first = feedArticles(
      new Map([
        [nos, [feedStory("a", null)]],
        [letter, [feedStory("b", null)]],
      ]),
      {},
      start,
    );
    const next = feedArticles(new Map([[letter, [feedStory("c", null)]]]), first.seen, start + day);
    assert.deepEqual(next.seen[nos], first.seen[nos]);
    assert.equal(Object.keys(next.seen[letter] ?? {}).length, 2);
    const last = feedArticles(new Map([[letter, []]]), next.seen, start + 3 * day + 1);
    assert.equal(Object.keys(last.seen[letter] ?? {}).length, 1);
  });

  it("forgets the feeds that left the Paper, and what an Edition that never reached the reader listed", () => {
    const sources = [{ sourceId: nos, trust: "normal" as const, sectionId: null }];
    const seen: SeenStories = { [nos]: { a: 1, b: 3 }, [letter]: { c: 2 } };
    assert.deepEqual(seenByReader(seen, sources, null), { [nos]: { a: 1, b: 3 } });
    assert.deepEqual(seenByReader(seen, sources, { cutoff: 2 }), { [nos]: { a: 1 } });
  });
});

describe("silenceOf", () => {
  it("tells an empty feed and one without a story for three months from one that goes on", () => {
    assert.equal(silenceOf([], start), "empty");
    assert.equal(silenceOf([feedStory("a", start - 91 * day)], start), "quiet");
    assert.equal(silenceOf([feedStory("a", start - 91 * day), feedStory("b", start - 89 * day)], start), null);
    assert.equal(silenceOf([feedStory("a", null)], start), null);
  });
});

describe("withFeedArticles", () => {
  it("joins a Story only at the same address, never by its words", () => {
    const pooled = article({ id: "p1", title: "Harbour reopens after storm" });
    const pool = [story("p1", [pooled])];
    const same = article({ id: "o1", sourceId: nos, canonicalUrl: pooled.canonicalUrl });
    const alike = article({ id: "o2", sourceId: nos, title: "Harbour reopens after storm" });
    const alsoAlike = article({ id: "o3", sourceId: letter, canonicalUrl: alike.canonicalUrl });
    assert.deepEqual(withFeedArticles(pool, [same, alike, alsoAlike]), [
      story("p1", [pooled, same]),
      story("o2", [alike, alsoAlike]),
    ]);
    assert.deepEqual(pool, [story("p1", [pooled])]);
  });
});
