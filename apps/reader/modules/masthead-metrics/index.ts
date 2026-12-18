import { requireOptionalNativeModule } from "expo";

type MastheadMetricsModule = {
  /** MetricKit payloads kept on the phone, as JSON, newest first. */
  readPayloads: () => Promise<string[]>;
};

const native = requireOptionalNativeModule<MastheadMetricsModule>("MastheadMetrics");

/** The MetricKit payloads this phone has received (spec 005, item 8). */
export async function readPayloads(): Promise<string[]> {
  if (native === null) {
    throw new Error("This build has no MastheadMetrics module; rebuild the app after adding it.");
  }
  return native.readPayloads();
}
