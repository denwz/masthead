import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { publisherOf } from "./Publishers.ts";

describe("publisherOf", () => {
  it("is the same for every feed of one publisher", () => {
    assert.equal(publisherOf("conversation-uk"), "The Conversation");
    assert.equal(publisherOf("conversation-tech"), publisherOf("conversation-ai"));
    assert.equal(publisherOf("commons-library"), publisherOf("lords-library"));
  });

  it("is a publisher's own name when it has one feed", () => {
    assert.equal(publisherOf("epoch-ai"), "Epoch AI");
  });

  it("keeps a feed the reader added on its own", () => {
    assert.equal(publisherOf("https://example.org/feed"), "https://example.org/feed");
  });
});
