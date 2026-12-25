import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { dayOfYear, moonOn } from "./Almanac.ts";

const amsterdam = "Europe/Amsterdam";

describe("moonOn", () => {
  /** Moments worked out with the PyEphem library, to the minute. */
  const phases = [
    ["new", "2026-12-09T00:51:47Z"],
    ["firstQuarter", "2026-12-17T05:42:36Z"],
    ["full", "2026-12-24T01:28:09Z"],
    ["lastQuarter", "2026-12-30T18:59:26Z"],
    ["full", "2027-01-22T12:17:18Z"],
  ] as const;

  it("knows the day of each phase", () => {
    for (const [phase, instant] of phases) {
      assert.deepEqual(moonOn(instant.slice(0, 10), "UTC"), { phase, days: 0 }, instant);
    }
  });

  it("counts the days after the nearest phase, or before it", () => {
    const days = ["24", "25", "26", "27", "28", "29", "30"].map((day) => moonOn(`2026-12-${day}`, amsterdam));
    assert.deepEqual(days, [
      { phase: "full", days: 0 },
      { phase: "full", days: 1 },
      { phase: "full", days: 2 },
      { phase: "full", days: 3 },
      { phase: "lastQuarter", days: -2 },
      { phase: "lastQuarter", days: -1 },
      { phase: "lastQuarter", days: 0 },
    ]);
  });

  it("counts days where the paper is read, because one moment has two dates", () => {
    assert.deepEqual(moonOn("2026-12-23", "America/New_York"), { phase: "full", days: 0 });
    assert.deepEqual(moonOn("2026-12-23", amsterdam), { phase: "full", days: -1 });
  });

  it("works before the year 2000 too", () => {
    assert.deepEqual(moonOn("1999-12-22", "UTC"), { phase: "full", days: 0 });
  });
});

describe("dayOfYear", () => {
  it("counts the day and those left, also in a leap year", () => {
    assert.deepEqual(dayOfYear("2026-01-01"), { day: 1, left: 364 });
    assert.deepEqual(dayOfYear("2026-12-25"), { day: 359, left: 6 });
    assert.deepEqual(dayOfYear("2028-12-31"), { day: 366, left: 0 });
  });
});
