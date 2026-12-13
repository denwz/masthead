import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { clusterFixture } from "../fixtures/ClusterFixture.ts";
import { clusterArticles } from "./Clustering.ts";
import { article, hour, shuffled, start } from "./testing/Builders.ts";

const articles = clusterFixture.map((labelled) => labelled.article);
const eventOf = new Map(clusterFixture.map((labelled) => [labelled.article.id, labelled.event]));

function pairs<T>(items: readonly T[]): [T, T][] {
  return items.flatMap((first, index) => items.slice(index + 1).map((second): [T, T] => [first, second]));
}

describe("clustering the labelled fixture", () => {
  const stories = clusterArticles(articles, []);
  const storyOf = new Map(stories.flatMap((story) => story.articles.map((member) => [member.id, story.key])));

  it("never puts two different events in one Story", () => {
    for (const story of stories) {
      const events = new Set(story.articles.map((member) => eventOf.get(member.id)));
      assert.equal(events.size, 1, `Story ${story.key} mixes ${[...events].join(", ")}`);
    }
  });

  it("finds at least 70% of same-event pairs", () => {
    const sameEvent = pairs(articles).filter(([a, b]) => eventOf.get(a.id) === eventOf.get(b.id));
    const found = sameEvent.filter(([a, b]) => storyOf.get(a.id) === storyOf.get(b.id));
    const recall = found.length / sameEvent.length;
    assert.ok(recall >= 0.7, `recall ${recall.toFixed(2)} (${found.length} of ${sameEvent.length} pairs)`);
  });

  it("gives the same Stories whatever order the articles arrive in", () => {
    for (const seed of [1, 2, 3]) {
      assert.deepEqual(clusterArticles(shuffled(articles, seed), []), stories);
    }
  });

  it("returns each Story's articles in arrival order, keyed by the first", () => {
    for (const story of stories) {
      const seen = story.articles.map((member) => member.firstSeenAt);
      assert.deepEqual(
        seen,
        [...seen].sort((a, b) => a - b),
      );
      assert.equal(story.key, story.articles[0]?.id);
    }
  });
});

describe("incremental clustering", () => {
  const first = article({
    id: "100",
    title: "Brennholt council approves tram extension to the airport",
    standfirst: "Councillors voted to extend the tram line by six kilometres to the airport.",
  });
  const later = article({
    id: "101",
    sourceId: "source-b",
    title: "Tram line to reach Brennholt airport after council vote",
    standfirst: "The six-kilometre tram extension to the airport was approved by the council.",
    publishedAt: start + 3 * hour,
    firstSeenAt: start + 3 * hour,
  });

  it("adds a new article to an existing Story, which keeps its key", () => {
    const [story] = clusterArticles([first], []);
    assert.ok(story);
    assert.deepEqual(clusterArticles([later], [story]), [{ key: "100", articles: [first, later] }]);
  });

  it("starts a new Story for the same words more than 36 hours later", () => {
    const muchLater = { ...later, publishedAt: start + 37 * hour, firstSeenAt: start + 37 * hour };
    const stories = clusterArticles([first, muchLater], []);
    assert.deepEqual(
      stories.map((story) => story.key),
      ["100", "101"],
    );
  });

  it("joins an article with the same canonical URL whatever its words", () => {
    const retitled = article({
      id: "102",
      canonicalUrl: first.canonicalUrl,
      title: "Update: airport route confirmed",
      firstSeenAt: start + hour,
    });
    assert.deepEqual(clusterArticles([first, retitled], []), [{ key: "100", articles: [first, retitled] }]);
  });

  it("ignores articles it already has", () => {
    const [story] = clusterArticles([first], []);
    assert.ok(story);
    assert.deepEqual(clusterArticles([first, later, later], [story]), [{ key: "100", articles: [first, later] }]);
  });

  it("never joins two articles from the same source by their words alone", () => {
    const template = "Latest travel advice, including safety and security, entry requirements and travel warnings.";
    const georgia = article({ id: "300", title: "Georgia travel advice", standfirst: template });
    const serbia = article({
      id: "301",
      title: "Serbia travel advice",
      standfirst: template,
      firstSeenAt: start + hour,
    });
    assert.deepEqual(
      clusterArticles([georgia, serbia], []).map((story) => story.key),
      ["300", "301"],
    );
  });

  it("gives an article with no significant words a Story of its own", () => {
    const empty = article({ id: "103", title: "It is", firstSeenAt: start + hour });
    assert.deepEqual(
      clusterArticles([first, empty], []).map((story) => story.key),
      ["100", "103"],
    );
  });

  it("breaks a tie between equally close Stories on the earlier key", () => {
    const tramA = article({ id: "200", title: "Brennholt tram airport extension vote" });
    const tramB = article({ id: "201", title: "Brennholt tram airport extension vote", sourceId: "source-b" });
    const [storyA, storyB] = [
      { key: "200", articles: [tramA] },
      { key: "201", articles: [tramB] },
    ];
    const joining = article({
      id: "202",
      sourceId: "source-c",
      title: "Brennholt tram airport extension vote",
      firstSeenAt: start + hour,
    });
    const result = clusterArticles([joining], [storyB, storyA]);
    assert.deepEqual(
      result.map((story) => story.articles.map((member) => member.id)),
      [["200", "202"], ["201"]],
    );
  });
});
