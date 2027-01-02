import { describe, expect, it } from "@jest/globals";

import { covers, madeOn, measurements, tapMeasurements } from "./DiagnosticsWords";
import type { Reading } from "./Readings";

const empty: Reading = {
  from: null,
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
};

describe("the diagnostics screen's words", () => {
  it("names the day or days a reading covers", () => {
    expect(covers({ ...empty, from: "2026-12-17 00:00:00 +0000", to: "2026-12-17 23:59:00 +0000" })).toBe(
      "Readings for Thursday, 17\u00a0December",
    );
    expect(covers({ ...empty, from: "2026-12-16 00:00:00 +0000", to: "2026-12-17 00:00:00 +0000" })).toBe(
      "Readings from Wednesday, 16\u00a0December to Thursday, 17\u00a0December",
    );
    expect(covers({ ...empty, from: "2026-12-17" })).toBe("Readings for Thursday, 17\u00a0December");
    expect(covers({ ...empty, from: "yesterday" })).toBe("Readings for days iOS did not name");
  });

  it("says what was not measured, and that there were no hangs", () => {
    expect(measurements(empty)).toEqual([
      { label: "Scroll hitches", value: "Not measured" },
      { label: "Launch to first frame, median", value: "Not measured" },
      { label: "Return to the app, median", value: "Not measured" },
      { label: "Hangs", value: "None" },
    ]);
    expect(measurements({ ...empty, hangCount: 3, hangMedianMs: 412.5 })[3]).toEqual({
      label: "Hangs",
      value: "3, 413 ms at the median",
    });
  });

  it("names the build and phone only as far as the payload does", () => {
    expect(madeOn(empty)).toBe("");
    expect(madeOn({ ...empty, appVersion: "0.1.0", device: "iPhone14,5" })).toBe("Version 0.1.0, on iPhone14,5.");
    expect(madeOn({ ...empty, os: "iPhone OS 26.2" })).toBe("With iPhone OS 26.2.");
  });
});

describe("the tap-to-article words", () => {
  it("labels the count, and rounds the times to whole milliseconds", () => {
    expect(
      tapMeasurements({ count: 20, medianMs: 91.6, p90Ms: 118.2, fingerMedianMs: 60.4, openingMedianMs: 31.5 }),
    ).toEqual([
      { label: "Stories opened", value: "20" },
      { label: "Tap to story, median", value: "92 ms" },
      { label: "Tap to story, 90th percentile", value: "118 ms" },
      { label: "Finger on the glass, median", value: "60 ms" },
      { label: "Finger lifted to story, median", value: "32 ms" },
    ]);
  });
});
