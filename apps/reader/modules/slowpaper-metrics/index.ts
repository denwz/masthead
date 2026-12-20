import { requireOptionalNativeModule } from "expo";

type SlowpaperMetricsModule = {
  /** Starts keeping the MetricKit payloads iOS delivers from now on. */
  startCollecting: () => void;
  /** MetricKit payloads kept on the phone, as JSON, newest first. */
  readPayloads: () => Promise<string[]>;
};

const native = requireOptionalNativeModule<SlowpaperMetricsModule>("SlowpaperMetrics");
const missing = "This build has no SlowpaperMetrics module; rebuild the app after adding it.";

/** Keeps this phone's MetricKit payloads for the diagnostics screen (spec 005, item 8). */
export function startCollecting(): void {
  if (native === null) {
    console.error(missing);
    return;
  }
  native.startCollecting();
}

/** The MetricKit payloads this phone has received (spec 005, item 8). */
export async function readPayloads(): Promise<string[]> {
  if (native === null) {
    throw new Error(missing);
  }
  return native.readPayloads();
}
