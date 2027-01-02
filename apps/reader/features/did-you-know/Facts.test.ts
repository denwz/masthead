import { describe, expect, it } from "@jest/globals";

import { facts } from "./Facts";

const longest = 240;

describe("the stock of facts", () => {
  it.each(facts.map((fact) => [fact.title, fact] as const))("“%s” is short and shows its source", (_, fact) => {
    expect(fact.text.length).toBeLessThanOrEqual(longest);
    expect(fact.source.url).toMatch(/^https:\/\//);
    expect(fact.source.name).not.toBe("");
  });

  it("has no fact twice, and one at most for a day", () => {
    expect(new Set(facts.map(({ title }) => title)).size).toBe(facts.length);
    const days = facts.flatMap(({ day }) => (day === undefined ? [] : [day]));
    expect(new Set(days).size).toBe(days.length);
    expect(days.every((day) => !Number.isNaN(Date.parse(`2028-${day}T00:00:00Z`)))).toBe(true);
  });
});
