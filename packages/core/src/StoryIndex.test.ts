import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { indexStoriesBySource, storiesForPaper } from "./StoryIndex.ts";
import { article, paper, story } from "./testing/Builders.ts";

const both = story("both", [article({ id: "1", sourceId: "a" }), article({ id: "2", sourceId: "b" })]);
const twiceFromA = story("twice", [article({ id: "3", sourceId: "a" }), article({ id: "4", sourceId: "a" })]);
const onlyC = story("only-c", [article({ id: "5", sourceId: "c" })]);

describe("story index", () => {
  const index = indexStoriesBySource([both, twiceFromA, onlyC]);

  it("lists each Story once under every source that covered it", () => {
    assert.deepEqual(
      [...index].map(([sourceId, stories]) => [sourceId, stories.map((candidate) => candidate.key)]),
      [
        ["a", ["both", "twice"]],
        ["b", ["both"]],
        ["c", ["only-c"]],
      ],
    );
  });

  it("gives a Paper each Story from its sources once", () => {
    const sources = ["a", "b", "d"].map((sourceId) => ({ sourceId, trust: "normal" as const, sectionId: null }));
    assert.deepEqual(
      storiesForPaper(index, paper({ sources })).map((candidate) => candidate.key),
      ["both", "twice"],
    );
  });
});
