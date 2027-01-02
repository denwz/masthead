import { describe, expect, it } from "@jest/globals";

import { addTiming, keptTimings, type TapTiming, timingSummary } from "./TapTimings";

const timing = (openingMs: number, fingerMs = 0): TapTiming => ({ fingerMs, openingMs });

describe("addTiming", () => {
  it("adds a timing to the end", () => {
    expect(addTiming([timing(80), timing(90)], timing(70))).toEqual([timing(80), timing(90), timing(70)]);
  });

  it("keeps only the latest hundred", () => {
    const full = Array.from({ length: keptTimings }, (_, index) => timing(index));
    const added = addTiming(full, timing(500));
    expect(added).toHaveLength(keptTimings);
    expect(added[0]).toEqual(timing(1));
    expect(added.at(-1)).toEqual(timing(500));
  });
});

describe("timingSummary", () => {
  it("is null with no timings", () => {
    expect(timingSummary([])).toBeNull();
  });

  it("gives the count, the median and the 90th percentile of the whole wait", () => {
    const timings = [timing(40, 50), timing(30, 40), timing(50, 60), timing(20, 60), timing(70, 30)];
    expect(timingSummary(timings)).toMatchObject({ count: 5, medianMs: 90, p90Ms: 110 });
  });

  it("gives the median of the finger and of the app's own work apart", () => {
    const timings = [timing(40, 50), timing(30, 90), timing(20, 70)];
    expect(timingSummary(timings)).toMatchObject({ fingerMedianMs: 70, openingMedianMs: 30 });
  });

  it("takes the middle two for the median of an even count", () => {
    expect(timingSummary([60, 70, 80, 90].map((ms) => timing(ms)))?.medianMs).toBe(75);
  });

  it("takes the nearest rank for the 90th percentile", () => {
    const timings = Array.from({ length: 20 }, (_, index) => timing((index + 1) * 10));
    expect(timingSummary(timings)?.p90Ms).toBe(180);
  });
});
