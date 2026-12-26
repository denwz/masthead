import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { fingerprintOf, readAhead, wordsOf } from "./ArticleText.ts";
import { article } from "./testing/Builders.ts";
import { holdsPhrase, phraseWords, simhash } from "./Text.ts";

describe("reading an article ahead of printing", () => {
  it("leaves nothing of its words to work out while printing", () => {
    let reads = 0;
    const harbour = article({ id: "1", standfirst: "Boats are back." });
    Object.defineProperty(harbour, "title", {
      get: () => {
        reads += 1;
        return "Harbour reopens";
      },
    });
    readAhead(harbour);
    const readAheadOfPrinting = reads;
    assert.deepEqual(fingerprintOf(harbour), simhash("Harbour reopens Boats are back."));
    assert.equal(holdsPhrase(wordsOf(harbour), phraseWords("boat")), true);
    assert.equal(reads, readAheadOfPrinting);
  });

  it("keeps two articles apart", () => {
    assert.notDeepEqual(
      fingerprintOf(article({ id: "1", title: "Harbour reopens" })),
      fingerprintOf(article({ id: "1", title: "Tram line closes" })),
    );
  });
});
