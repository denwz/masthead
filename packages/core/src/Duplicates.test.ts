import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { TrustTier } from "./Domain.ts";
import { copiesOf, distinctArticles } from "./Duplicates.ts";
import { article, hour, start } from "./testing/Builders.ts";

const trust: Record<string, TrustTier> = { wire: "occasional", paper: "trusted", local: "normal" };
const trustOf = (sourceId: string): TrustTier => trust[sourceId] ?? "normal";

const ofNoSection = (): boolean => false;

const wireTitle = "Kelmouth harbour reopens eight weeks after October storm";
const wireStandfirst = "Fishing boats returned to the inner harbour on Sunday after repairs to the breached sea wall.";

describe("distinct articles", () => {
  it("treats the same canonical URL as one article and keeps the higher-trust copy", () => {
    const fromWire = article({ id: "1", sourceId: "wire", canonicalUrl: "https://a.example/x", title: "One" });
    const fromPaper = article({ id: "2", sourceId: "paper", canonicalUrl: "https://a.example/x", title: "Two" });
    assert.deepEqual(distinctArticles([fromWire, fromPaper], trustOf, ofNoSection), [fromPaper]);
  });

  it("keeps the copy from a feed of the Story's Section when trust is equal, though not over higher trust", () => {
    const address = { canonicalUrl: "https://a.example/x" };
    const general = article({ id: "1", sourceId: "local", ...address });
    const subject = article({ id: "2", sourceId: "tech", publishedAt: start + hour, ...address });
    const trusted = article({ id: "3", sourceId: "paper", ...address });
    const fromTech = (candidate: { sourceId: string }): boolean => candidate.sourceId === "tech";
    assert.deepEqual(distinctArticles([general, subject], trustOf, fromTech), [subject]);
    assert.deepEqual(distinctArticles([general, subject, trusted], trustOf, fromTech), [trusted]);
  });

  it("treats syndicated copy with near-identical text as one article", () => {
    const fromWire = article({ id: "1", sourceId: "wire", title: wireTitle, standfirst: wireStandfirst });
    const fromLocal = article({
      id: "2",
      sourceId: "local",
      title: wireTitle.toUpperCase(),
      standfirst: `${wireStandfirst.replace("Sunday", "Sunday,")} `,
    });
    assert.deepEqual(distinctArticles([fromWire, fromLocal], trustOf, ofNoSection), [fromLocal]);
  });

  it("keeps the earliest copy when trust is equal", () => {
    const later = article({ id: "1", title: wireTitle, standfirst: wireStandfirst, publishedAt: start + hour });
    const earlier = article({ id: "2", title: wireTitle, standfirst: wireStandfirst, publishedAt: start });
    assert.deepEqual(distinctArticles([later, earlier], trustOf, ofNoSection), [earlier]);
  });

  it("keeps articles whose text differs", () => {
    const harbour = article({ id: "1", title: wireTitle, standfirst: wireStandfirst });
    const festival = article({
      id: "2",
      title: "Kelmouth harbour festival returns in June with tall ships",
      standfirst: "Organisers say four tall ships and a seafood market will come to the harbour for three days.",
    });
    assert.deepEqual(distinctArticles([festival, harbour], trustOf, ofNoSection), [harbour, festival]);
  });

  it("orders kept articles by trust, then time, then id", () => {
    const a = article({ id: "b", sourceId: "local", title: "Alpha story about tides", publishedAt: start });
    const b = article({ id: "a", sourceId: "local", title: "Beta story about trams", publishedAt: start });
    const c = article({ id: "c", sourceId: "paper", title: "Gamma story about frogs", publishedAt: start + hour });
    assert.deepEqual(
      distinctArticles([a, b, c], trustOf, ofNoSection).map((kept) => kept.id),
      ["c", "a", "b"],
    );
  });
});

describe("copies of articles", () => {
  it("are at the same address or have near-identical text", () => {
    const isCopy = copiesOf([article({ id: "1", title: wireTitle, standfirst: wireStandfirst })]);
    assert.equal(
      isCopy(article({ id: "2", canonicalUrl: "https://source-a.example/1", title: "Another headline" })),
      true,
    );
    assert.equal(isCopy(article({ id: "3", title: wireTitle.toUpperCase(), standfirst: wireStandfirst })), true);
    assert.equal(isCopy(article({ id: "4", title: "Another headline", standfirst: null })), false);
  });

  it("are not the issues of a reader's feed that gives each the same headline and nothing else", () => {
    const issue = (day: number, fields: { sourceId?: string; standfirst?: string | null } = {}) =>
      article({
        id: `${day}`,
        canonicalUrl: `https://letter.example/${day}`,
        sourceId: "feed:https://letter.example/rss",
        title: "The news of today",
        standfirst: null,
        ...fields,
      });
    const isCopy = copiesOf([issue(1)]);
    assert.equal(isCopy(issue(2)), false);
    assert.equal(isCopy(issue(1)), true);
    assert.equal(isCopy(issue(2, { sourceId: "feed:https://other.example/rss" })), true);
    assert.equal(copiesOf([issue(1, { sourceId: "wire" })])(issue(2, { sourceId: "wire" })), true);
    const standfirst = wireStandfirst;
    assert.equal(copiesOf([issue(1, { standfirst })])(issue(2, { standfirst })), true);
    assert.equal(isCopy(issue(2, { standfirst: "" })), true);
  });
});
