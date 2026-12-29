import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { publisherOf } from "./Publishers.ts";

describe("publisherOf", () => {
  it("is one name for all feeds of a publisher", () => {
    assert.equal(publisherOf("conversation-uk"), "The Conversation");
    assert.equal(publisherOf("conversation-ai"), publisherOf("conversation-uk"));
    assert.equal(publisherOf("post-parliament"), publisherOf("lords-library"));
  });

  it("keeps publishers with different names apart, also when their addresses are alike", () => {
    assert.notEqual(publisherOf("ncsc"), publisherOf("govuk-news"));
    assert.notEqual(publisherOf("nsf"), publisherOf("noirlab"));
  });

  it("is the source itself when we have no name for it", () => {
    assert.equal(publisherOf("somewhere"), "somewhere");
  });
});
