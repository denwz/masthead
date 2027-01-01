import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isSamePublisher } from "./Publishers.ts";
import { article } from "./testing/Builders.ts";

describe("isSamePublisher", () => {
  const isSame = (a: [sourceId: string, canonicalUrl: string], b: [sourceId: string, canonicalUrl: string]): boolean =>
    isSamePublisher(
      article({ id: "1", sourceId: a[0], canonicalUrl: a[1] }),
      article({ id: "2", sourceId: b[0], canonicalUrl: b[1] }),
    );

  it("goes by the publisher's name for our own feeds", () => {
    assert.ok(
      isSame(["commons-library", "https://commonslibrary.example/1"], ["lords-library", "https://lords.example/2"]),
    );
    assert.ok(!isSame(["epoch-ai", "https://epoch.example/1"], ["eff", "https://www.eff.example/2"]));
  });

  it("keeps our feeds with different names apart, also when one's address ends with the other's", () => {
    assert.ok(!isSame(["govuk-news", "https://www.gov.uk/1"], ["ncsc", "https://www.ncsc.gov.uk/2"]));
  });

  it("goes by the site for feeds the reader added, one of ours beside it included", () => {
    assert.ok(isSame(["own-1", "https://www.courier.example/1"], ["own-2", "https://sport.courier.example/2"]));
    assert.ok(isSame(["own-1", "https://theconversation.com/1"], ["conversation-uk", "https://theconversation.com/2"]));
    assert.ok(!isSame(["own-1", "https://courier.example/1"], ["own-2", "https://thecourier.example/2"]));
  });

  it("is true for one feed, whatever sites its stories open at", () => {
    assert.ok(isSame(["own-1", "https://a.example/1"], ["own-1", "https://b.example/2"]));
  });
});
