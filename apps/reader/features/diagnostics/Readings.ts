/** What the diagnostics screen shows from one MetricKit payload (spec 005, item 8). */
export type Reading = {
  /** The day or days the payload covers, as ISO times. */
  from: string | null;
  to: string | null;
  appVersion: string | null;
  build: string | null;
  device: string | null;
  os: string | null;
  /** Time spent hitching while scrolling, in milliseconds per second of scrolling. */
  scrollHitchMsPerSecond: number | null;
  /** Median time from tapping the icon to the first frame. */
  launchMedianMs: number | null;
  /** Median time to come back from the background. */
  resumeMedianMs: number | null;
  hangCount: number | null;
  hangMedianMs: number | null;
};

type Json = Record<string, unknown>;

function objectAt(value: unknown, key: string): Json | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const inner = (value as Json)[key];
  return typeof inner === "object" && inner !== null ? (inner as Json) : null;
}

function textAt(value: Json | null, key: string): string | null {
  const inner = value?.[key];
  return typeof inner === "string" && inner.length > 0 ? inner : null;
}

const durationPattern = /^\s*(-?\d+(?:\.\d+)?)\s*(ms|s|sec)\s*$/;

/** MetricKit writes durations as measurements, such as "120 ms" or "1.5 s". */
export function millisecondsOf(text: unknown): number | null {
  if (typeof text !== "string") {
    return null;
  }
  const match = durationPattern.exec(text);
  if (match === null) {
    return null;
  }
  const value = Number(match[1]);
  return match[2] === "ms" ? value : value * 1000;
}

/** "4.2 ms per s" as milliseconds per second. */
export function ratioOf(text: unknown): number | null {
  if (typeof text !== "string") {
    return null;
  }
  const match = /^\s*(\d+(?:\.\d+)?)\s*ms per s\s*$/.exec(text);
  return match === null ? null : Number(match[1]);
}

type Bucket = { start: number; end: number; count: number };

function bucketsOf(histogram: Json | null): Bucket[] {
  const values = histogram?.histogramValue;
  if (typeof values !== "object" || values === null) {
    return [];
  }
  const buckets: Bucket[] = [];
  for (const entry of Object.values(values as Json)) {
    const bucket = entry as Json;
    const start = millisecondsOf(bucket.bucketStart);
    const end = millisecondsOf(bucket.bucketEnd);
    const count = typeof bucket.bucketCount === "number" ? bucket.bucketCount : null;
    if (start !== null && end !== null && count !== null && count > 0) {
      buckets.push({ start, end, count });
    }
  }
  return buckets.sort((a, b) => a.start - b.start);
}

/** The middle of the bucket that holds the median, and how many samples there were. */
export function histogramSummary(histogram: Json | null): { count: number; medianMs: number } | null {
  const buckets = bucketsOf(histogram);
  const count = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  let seen = 0;
  for (const bucket of buckets) {
    seen += bucket.count;
    if (seen * 2 >= count) {
      return { count, medianMs: (bucket.start + bucket.end) / 2 };
    }
  }
  return null;
}

/** One payload's readings, or null when the text is not a MetricKit payload at all. */
export function readingOf(json: string): Reading | null {
  let payload: unknown;
  try {
    payload = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return null;
  }
  const root = payload as Json;
  const meta = objectAt(root, "metaData");
  const launches = objectAt(root, "applicationLaunchMetrics");
  const hangs = histogramSummary(
    objectAt(objectAt(root, "applicationResponsivenessMetrics"), "histogrammedAppHangTime"),
  );
  return {
    from: textAt(root, "timeStampBegin"),
    to: textAt(root, "timeStampEnd"),
    appVersion: textAt(root, "appVersion") ?? textAt(meta, "appVersion"),
    build: textAt(meta, "appBuildVersion"),
    device: textAt(meta, "deviceType"),
    os: textAt(meta, "osVersion"),
    scrollHitchMsPerSecond: ratioOf(objectAt(root, "animationMetrics")?.scrollHitchTimeRatio),
    launchMedianMs: histogramSummary(objectAt(launches, "histogrammedTimeToFirstDrawKey"))?.medianMs ?? null,
    resumeMedianMs: histogramSummary(objectAt(launches, "histogrammedResumeTime"))?.medianMs ?? null,
    hangCount: hangs?.count ?? null,
    hangMedianMs: hangs?.medianMs ?? null,
  };
}

/** Every kept payload that could be read, newest first, as the store keeps them. */
export function readingsOf(payloads: readonly string[]): Reading[] {
  return payloads.flatMap((payload) => {
    const reading = readingOf(payload);
    return reading === null ? [] : [reading];
  });
}
