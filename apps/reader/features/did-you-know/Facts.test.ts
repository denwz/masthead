import { describe, expect, it } from "@jest/globals";

import { subjects } from "@slowpaper/core";

import { textOfAsset } from "../back-page/StockFixture";
import { factsFrom } from "./Facts";

const facts = factsFrom(textOfAsset("facts-en.txt"));

const longest = 240;

describe("the stock of facts", () => {
  it.each(facts.map((fact) => [fact.title, fact] as const))("“%s” is short and shows its source", (_, fact) => {
    expect(fact.text.length).toBeLessThanOrEqual(longest);
    expect(fact.source.url).toMatch(/^https:\/\//);
    expect(fact.source.name).not.toBe("");
  });

  it("has a subject only from the ones a new reader can choose", () => {
    const known = subjects.map(({ id }) => id);
    expect(facts.filter(({ subject }) => subject !== undefined && !known.includes(subject))).toEqual([]);
  });

  it("has no fact twice, and one at most for a day", () => {
    expect(new Set(facts.map(({ title }) => title)).size).toBe(facts.length);
    expect(new Set(facts.map(({ id }) => id)).size).toBe(facts.length);
    const days = facts.flatMap(({ day }) => (day === undefined ? [] : [day]));
    expect(new Set(days).size).toBe(days.length);
    expect(days.every((day) => !Number.isNaN(Date.parse(`2028-${day}T00:00:00Z`)))).toBe(true);
  });
});
