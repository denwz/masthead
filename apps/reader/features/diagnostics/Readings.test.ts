import { describe, expect, it } from "@jest/globals";

import payload from "./fixtures/MetricPayload.json";
import { histogramSummary, millisecondsOf, ratioOf, readingOf, readingsOf } from "./Readings";

const json = JSON.stringify(payload);

describe("readingOf", () => {
  it("reads the scroll hitch ratio, launch, resume and hang times, and where they came from", () => {
    expect(readingOf(json)).toEqual({
      from: "2026-12-17 00:00:00 +0000",
      to: "2026-12-17 23:59:00 +0000",
      appVersion: "0.1.0",
      build: "12",
      device: "iPhone14,5",
      os: "iPhone OS 26.2 (23C55)",
      scrollHitchMsPerSecond: 4.2,
      launchMedianMs: 415,
      resumeMedianMs: 65,
      hangCount: 2,
      hangMedianMs: 255,
    });
  });

  it("leaves out what a payload does not carry", () => {
    expect(readingOf('{"timeStampBegin":"2026-12-17"}')).toEqual({
      from: "2026-12-17",
      to: null,
      appVersion: null,
      build: null,
      device: null,
      os: null,
      scrollHitchMsPerSecond: null,
      launchMedianMs: null,
      resumeMedianMs: null,
      hangCount: null,
      hangMedianMs: null,
    });
  });

  it("is null for text that is not a payload", () => {
    for (const text of ["not json", "[]", "null", "42"]) {
      expect(readingOf(text)).toBeNull();
    }
  });
});

describe("readingsOf", () => {
  it("keeps the payloads it can read, in order", () => {
    expect(readingsOf([json, "garbage", json])).toHaveLength(2);
  });
});

describe("measurements", () => {
  it("reads durations in milliseconds or seconds", () => {
    expect(millisecondsOf("120 ms")).toBe(120);
    expect(millisecondsOf("1.5 s")).toBe(1500);
    expect(millisecondsOf("2 sec")).toBe(2000);
    expect(millisecondsOf("2 min")).toBeNull();
    expect(millisecondsOf(120)).toBeNull();
  });

  it("reads a ratio in milliseconds per second", () => {
    expect(ratioOf("0.37 ms per s")).toBe(0.37);
    expect(ratioOf("37%")).toBeNull();
    expect(ratioOf(undefined)).toBeNull();
  });

  it("finds the median bucket of a histogram, skipping empty or unreadable buckets", () => {
    expect(
      histogramSummary({
        histogramValue: [
          { bucketCount: 0, bucketStart: "0 ms", bucketEnd: "10 ms" },
          { bucketCount: 2, bucketStart: "100 ms", bucketEnd: "110 ms" },
          { bucketCount: "2", bucketStart: "200 ms", bucketEnd: "210 ms" },
          { bucketCount: 1, bucketStart: "soon", bucketEnd: "later" },
        ],
      }),
    ).toEqual({ count: 2, medianMs: 105 });
    expect(histogramSummary(null)).toBeNull();
    expect(histogramSummary({ histogramValue: "none" })).toBeNull();
  });
});
