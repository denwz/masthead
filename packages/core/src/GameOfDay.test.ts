import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { gameOfDay } from "./GameOfDay.ts";

describe("the game of a day", () => {
  it("is the next one every day, and begins again after the last", () => {
    const stock = ["a", "b", "c"];
    const first = "2027-01-02";
    assert.deepEqual(
      ["2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-01"].map((date) =>
        gameOfDay(date, stock, first),
      ),
      ["a", "b", "c", "a", "c"],
    );
  });
});
