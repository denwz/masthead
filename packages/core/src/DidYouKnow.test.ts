import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type Fact, factOn } from "./DidYouKnow.ts";

function fact(title: string, day?: string): Fact {
  return { title, text: "It is so.", source: { name: "A page", url: "https://example.org" }, ...(day && { day }) };
}

const facts = [fact("one"), fact("two"), fact("new year", "01-01"), fact("three")];
const titleOn = (date: string): string | undefined => factOn(date, facts)?.title;

describe("factOn", () => {
  it("gives the fact of the day first", () => {
    assert.equal(titleOn("2027-01-01"), "new year");
    assert.equal(titleOn("2028-01-01"), "new year");
  });

  it("lets the others take turns, so that none comes back before all were printed", () => {
    const days = ["02", "03", "04", "05", "06", "07"].map((day) => titleOn(`2027-01-${day}`));
    assert.equal(new Set(days.slice(0, 3)).size, 3);
    assert.deepEqual(days.slice(3), days.slice(0, 3));
    assert.ok(!days.includes("new year"));
  });

  it("gives none when there is none", () => {
    assert.equal(factOn("2027-01-02", []), null);
    assert.equal(factOn("2027-01-02", [fact("new year", "01-01")]), null);
  });
});
