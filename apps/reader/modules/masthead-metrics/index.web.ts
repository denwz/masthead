/** MetricKit is iOS only; the web reader has no readings. */
export async function readPayloads(): Promise<string[]> {
  return [];
}
