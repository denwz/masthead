import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type Fact, factOn, type PrintedFacts } from "./DidYouKnow.ts";

function fact(id: string, more: Pick<Fact, "day" | "subject"> = {}): Fact {
  return { id, title: id, text: "It is so.", source: { name: "A page", url: "https://example.org" }, ...more };
}

const everybody = ["one", "two", "three"].map((id) => fact(id));
const newYear = fact("new year", { day: "01-01" });
const ofSubjects = ["space", "nature", "arts"].flatMap((subject) =>
  [1, 2, 3].map((index) => fact(`${subject} ${index}`, { subject })),
);
const stock = [newYear, ...everybody, ...ofSubjects];

function dateAfter(days: number, from = "2027-01-02"): string {
  return new Date(Date.parse(from) + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** What one phone prints on the days after each other. */
function printedOn(
  days: number,
  { subjects = [], facts = stock, from, printed = {} }: Partial<Reading> = {},
): { ids: string[]; printed: PrintedFacts } {
  const kept: Record<string, string> = { ...printed };
  const ids = Array.from({ length: days }, (_, day) => {
    const date = dateAfter(day, from);
    const id = factOn(date, facts, { subjects, printed: kept, kept: null, withdrawn: [] })?.id ?? "none";
    kept[id] = date;
    return id;
  });
  return { ids, printed: kept };
}
type Reading = { subjects: string[]; facts: Fact[]; from: string; printed: PrintedFacts };

describe("factOn", () => {
  const nobody = { subjects: [], printed: {}, kept: null, withdrawn: [] };

  it("gives the fact of the day first, each year", () => {
    assert.equal(factOn("2027-01-01", stock, nobody), newYear);
    assert.equal(factOn("2028-01-01", stock, { ...nobody, printed: { "new year": "2027-01-01" } }), newYear);
  });

  it("brings none back before all that fit the reader were printed, and then the one from longest ago", () => {
    const { ids } = printedOn(12, { subjects: ["nature"] });
    assert.equal(new Set(ids.slice(0, 6)).size, 6);
    assert.deepEqual(ids.slice(6), ids.slice(0, 6));
    assert.ok(!ids.some((id) => id.startsWith("space") || id === "new year"));
  });

  it("lets the reader's subjects and the facts for everybody take turns, the subjects first", () => {
    const { ids } = printedOn(6, { subjects: ["nature", "space"] });
    assert.deepEqual(ids, ["nature 1", "space 1", "one", "nature 2", "space 2", "two"]);
  });

  it("goes on with what is left when one kind has run out", () => {
    const { ids } = printedOn(4, { subjects: ["space"], facts: [fact("one"), ...ofSubjects] });
    assert.deepEqual(ids, ["space 1", "one", "space 2", "space 3"]);
  });

  it("brings new facts next when a batch is added, and none of the old ones early", () => {
    const { printed } = printedOn(3, { facts: everybody });
    const { ids } = printedOn(3, { facts: [fact("four"), ...everybody, fact("five")], from: "2027-01-05", printed });
    assert.deepEqual(ids, ["four", "five", "one"]);
  });

  it("keeps the fact a paper has, also when another paper of that day has another, unless it no longer fits", () => {
    const printed = { one: "2027-01-02", "space 1": "2027-01-02" };
    const reader = { ...nobody, printed, kept: "space 1" };
    assert.equal(factOn("2027-01-02", stock, { ...reader, subjects: ["nature", "space"] })?.id, "space 1");
    assert.equal(factOn("2027-01-02", stock, { ...reader, subjects: ["nature"] })?.id, "one");
  });

  it("gives a second paper of the same day the fact of the first when it fits, so that only one is used up", () => {
    const reader = { ...nobody, printed: { "space 1": "2027-01-02", one: "2027-01-01" } };
    assert.equal(factOn("2027-01-02", stock, { ...reader, subjects: ["nature", "space"] })?.id, "space 1");
    assert.equal(factOn("2027-01-02", stock, reader)?.id, "two");
  });

  it("never gives one that was withdrawn, also not in the paper that had it", () => {
    const printed = { one: "2027-01-02" };
    assert.equal(factOn("2027-01-02", stock, { ...nobody, printed, kept: "one", withdrawn: ["one"] })?.id, "two");
    assert.equal(factOn("2027-01-01", stock, { ...nobody, withdrawn: ["new year"] })?.id, "one");
  });

  it("brings none twice in 366 days for any choice, when there are enough for everybody", () => {
    const facts = [...Array.from({ length: 366 }, (_, index) => fact(`fact ${index}`)), ...ofSubjects];
    for (const subjects of [[], ["space"], ["space", "nature", "arts", "history"]]) {
      assert.equal(new Set(printedOn(366, { subjects, facts }).ids).size, 366);
    }
  });

  it("gives none when there is none", () => {
    assert.equal(factOn("2027-01-02", [], nobody), null);
    assert.equal(factOn("2027-01-02", [newYear, ...ofSubjects], nobody), null);
  });
});
