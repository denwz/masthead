import { describe, expect, it } from "@jest/globals";

import { addTiming, keptTimings, timingSummary } from "./TapTimings";

describe("addTiming", () => {
  it("adds a timing to the end", () => {
    expect(addTiming([80, 90], 70)).toEqual([80, 90, 70]);
  });

  it("keeps only the latest hundred", () => {
    const full = Array.from({ length: keptTimings }, (_, index) => index);
    const added = addTiming(full, 500);
    expect(added).toHaveLength(keptTimings);
    expect(added[0]).toBe(1);
    expect(added.at(-1)).toBe(500);
  });
});

describe("timingSummary", () => {
  it("is null with no timings", () => {
    expect(timingSummary([])).toBeNull();
  });

  it("gives the count, the median and the 90th percentile", () => {
    expect(timingSummary([90, 70, 110, 80, 100])).toEqual({ count: 5, medianMs: 90, p90Ms: 110 });
  });

  it("takes the middle two for the median of an even count", () => {
    expect(timingSummary([60, 70, 80, 90])?.medianMs).toBe(75);
  });

  it("takes the nearest rank for the 90th percentile", () => {
    const timings = Array.from({ length: 20 }, (_, index) => (index + 1) * 10);
    expect(timingSummary(timings)?.p90Ms).toBe(180);
  });
});
