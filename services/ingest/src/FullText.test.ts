import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { wholeText } from "./FullText.ts";

const pageUrl = "https://courier.example/news/harbour";

describe("wholeText", () => {
  it("reads a feed's HTML as a browser does, without its comments and NUL characters", () => {
    assert.deepEqual(wholeText('<p>The <!-- old --><a href="/wall">wall</a> he\u0000ld.<p>End.', pageUrl), [
      {
        kind: "paragraph",
        runs: [{ text: "The " }, { text: "wall", url: "https://courier.example/wall" }, { text: " held." }],
      },
      { kind: "paragraph", runs: [{ text: "End." }] },
    ]);
  });

  it("takes nothing of a story that isn't whole, or is too deep to be one", () => {
    for (const html of ["<p>Before.</p><table></table>", "<div>".repeat(10_000)]) {
      assert.equal(wholeText(html, pageUrl), null);
    }
  });
});
