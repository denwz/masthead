import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { TrustTier } from "./Domain.ts";
import { distinctArticles } from "./Duplicates.ts";
import { article, hour, start } from "./testing/Builders.ts";

const trust: Record<string, TrustTier> = { wire: "occasional", paper: "trusted", local: "normal" };
const trustOf = (sourceId: string): TrustTier => trust[sourceId] ?? "normal";

const wireTitle = "Kelmouth harbour reopens eight weeks after October storm";
const wireStandfirst = "Fishing boats returned to the inner harbour on Sunday after repairs to the breached sea wall.";

describe("distinct articles", () => {
  it("treats the same canonical URL as one article and keeps the higher-trust copy", () => {
    const fromWire = article({ id: "1", sourceId: "wire", canonicalUrl: "https://a.example/x", title: "One" });
    const fromPaper = article({ id: "2", sourceId: "paper", canonicalUrl: "https://a.example/x", title: "Two" });
    assert.deepEqual(distinctArticles([fromWire, fromPaper], trustOf), [fromPaper]);
  });

  it("treats syndicated copy with near-identical text as one article", () => {
    const fromWire = article({ id: "1", sourceId: "wire", title: wireTitle, standfirst: wireStandfirst });
    const fromLocal = article({
      id: "2",
      sourceId: "local",
      title: wireTitle.toUpperCase(),
      standfirst: `${wireStandfirst.replace("Sunday", "Sunday,")} `,
    });
    assert.deepEqual(distinctArticles([fromWire, fromLocal], trustOf), [fromLocal]);
  });

  it("keeps the earliest copy when trust is equal", () => {
    const later = article({ id: "1", title: wireTitle, standfirst: wireStandfirst, publishedAt: start + hour });
    const earlier = article({ id: "2", title: wireTitle, standfirst: wireStandfirst, publishedAt: start });
    assert.deepEqual(distinctArticles([later, earlier], trustOf), [earlier]);
  });

  it("keeps articles whose text differs", () => {
    const harbour = article({ id: "1", title: wireTitle, standfirst: wireStandfirst });
    const festival = article({
      id: "2",
      title: "Kelmouth harbour festival returns in June with tall ships",
      standfirst: "Organisers say four tall ships and a seafood market will come to the harbour for three days.",
    });
    assert.deepEqual(distinctArticles([festival, harbour], trustOf), [harbour, festival]);
  });

  it("orders kept articles by trust, then time, then id", () => {
    const a = article({ id: "b", sourceId: "local", title: "Alpha story about tides", publishedAt: start });
    const b = article({ id: "a", sourceId: "local", title: "Beta story about trams", publishedAt: start });
    const c = article({ id: "c", sourceId: "paper", title: "Gamma story about frogs", publishedAt: start + hour });
    assert.deepEqual(
      distinctArticles([a, b, c], trustOf).map((kept) => kept.id),
      ["c", "a", "b"],
    );
  });
});
