import { shortDate } from "../edition/Words";
import type { Reading } from "./Readings";
import type { TimingSummary } from "./TapTimings";

export const title = "Diagnostics";

export const intro =
  "This iPhone’s own measurements: how fast stories open, and Apple’s MetricKit readings. Send the team a screenshot. Nothing here leaves the phone.";

export const tapTimings = {
  title: "Opening a story",
  none: "No stories opened yet. Open a few from the Edition and look again.",
  failed: "The timings for opening a story could not be read.",
};

/** The tap-to-article timings, labelled like the MetricKit readings (spec 006, item 7). */
export function tapMeasurements(summary: TimingSummary): Measurement[] {
  return [
    { label: "Stories opened", value: String(summary.count) },
    { label: "Tap to story, median", value: `${Math.round(summary.medianMs)} ms` },
    { label: "Tap to story, 90th percentile", value: `${Math.round(summary.p90Ms)} ms` },
    { label: "Finger on the glass, median", value: `${Math.round(summary.fingerMedianMs)} ms` },
    { label: "Finger lifted to story, median", value: `${Math.round(summary.openingMedianMs)} ms` },
  ];
}

export const noReadings = {
  title: "No readings yet.",
  body: "iOS delivers them about once a day, for the day before. Use the app as usual and look again tomorrow.",
};

export const readingsFailed = {
  title: "The readings could not be read.",
  body: "This phone’s measurements didn’t load. Try again, and if it keeps happening, tell the team.",
  action: "Try again",
};

const notMeasured = "Not measured";

function dayOf(timestamp: string | null): string | null {
  const match = timestamp === null ? null : /^(\d{4}-\d{2}-\d{2})/.exec(timestamp);
  return match === null ? null : shortDate(match[1] as string);
}

/** "Readings for Thursday, 17 December", or the first and last day when a payload spans two. */
export function covers(reading: Reading): string {
  const from = dayOf(reading.from);
  const to = dayOf(reading.to);
  if (from === null) {
    return "Readings for days iOS did not name";
  }
  return to === null || to === from ? `Readings for ${from}` : `Readings from ${from} to ${to}`;
}

export type Measurement = { label: string; value: string };

function milliseconds(value: number | null): string {
  return value === null ? notMeasured : `${Math.round(value)} ms`;
}

/** Each reading with its label, in the order the screen prints them. */
export function measurements(reading: Reading): Measurement[] {
  const hitches = reading.scrollHitchMsPerSecond;
  const hangs =
    reading.hangCount === null ? "None" : `${reading.hangCount}, ${milliseconds(reading.hangMedianMs)} at the median`;
  return [
    {
      label: "Scroll hitches",
      value: hitches === null ? notMeasured : `${hitches.toFixed(1)} ms per second, ${(hitches / 10).toFixed(2)}%`,
    },
    { label: "Launch to first frame, median", value: milliseconds(reading.launchMedianMs) },
    { label: "Return to the app, median", value: milliseconds(reading.resumeMedianMs) },
    { label: "Hangs", value: hangs },
  ];
}

/** "Version 0.1.0, build 12, on iPhone14,5 with iPhone OS 26.2." */
export function madeOn(reading: Reading): string {
  const parts = [
    reading.appVersion === null ? null : `Version ${reading.appVersion}`,
    reading.build === null ? null : `build ${reading.build}`,
    reading.device === null ? null : `on ${reading.device}`,
  ].filter((part): part is string => part !== null);
  const os = reading.os === null ? "" : ` with ${reading.os}`;
  const line = `${parts.join(", ")}${os}`.trim();
  return line.length === 0 ? "" : `${line.charAt(0).toUpperCase()}${line.slice(1)}.`;
}
