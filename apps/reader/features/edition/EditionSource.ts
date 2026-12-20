import fixtureBundle from "@slowpaper/core/fixtures/EditionBundle.json";
import NetInfo from "@react-native-community/netinfo";
import { parseEditionBundle, readerHour } from "@slowpaper/core";

/** What asking for a JSON file, such as today's Edition, came to, before its contents are checked. */
export type FetchedJson =
  | { kind: "fetched"; json: unknown }
  /** The request failed and the device has no network: the reader is offline. */
  | { kind: "offline"; cause: unknown }
  /**
   * Nothing usable came back, though the device has a network: a slow or failing server, or a bad answer.
   * `missing` when the server says there is no such file.
   */
  | { kind: "failed"; reason: string; missing?: true };

/** The one form of fetch this needs, so a test can stand in for it. */
export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** Whether the device has a network at all. Only then may the screen say the reader is offline. */
export type NetworkCheck = () => Promise<boolean>;

/** Past this the saved Edition shows instead: five seconds to the first story (tenet 4). */
export const editionFetchTimeoutMs = 5_000;

async function deviceHasNetwork(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return state.isConnected !== false;
}

/** Supabase Storage answers a missing public object with 400 and the 404 in its body. */
async function saysNotFound(response: Response): Promise<boolean> {
  try {
    const body: unknown = await response.json();
    return typeof body === "object" && body !== null && "statusCode" in body && String(body.statusCode) === "404";
  } catch {
    // Not JSON: the status alone says what went wrong.
    return false;
  }
}

export async function fetchJson(
  url: string,
  fetchImpl: Fetcher = fetch,
  hasNetwork: NetworkCheck = deviceHasNetwork,
  timeoutMs: number = editionFetchTimeoutMs,
): Promise<FetchedJson> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetchImpl(url, { headers: { accept: "application/json" }, signal: controller.signal });
  } catch (cause) {
    if (!(await hasNetwork())) {
      return { kind: "offline", cause };
    }
    const what = controller.signal.aborted
      ? `did not answer within ${timeoutMs} ms`
      : `could not be reached: ${String(cause)}`;
    return { kind: "failed", reason: `${url} ${what}` };
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    const missing = response.status === 404 || (await saysNotFound(response));
    return { kind: "failed", reason: `${url} answered ${response.status}`, ...(missing ? { missing } : {}) };
  }
  try {
    return { kind: "fetched", json: await response.json() };
  } catch (cause) {
    return { kind: "failed", reason: `${url} did not send JSON: ${String(cause)}` };
  }
}

/** The base address Editions are published under, without its trailing slash; null when the build has none. */
export function editionsBase(base: string | undefined = process.env.EXPO_PUBLIC_EDITIONS_URL): string | null {
  return base === undefined || base.length === 0 ? null : base.replace(/\/+$/, "");
}

/** The Paper the made-up fixture Edition belongs to. */
export const fixturePaperId = fixtureBundle.paper.id;

/**
 * The reader's Edition of a Paper, or the reader's story pool, for a delivery (docs/specs/010-your-morning.md,
 * item 4): the hourly file of the UTC hour that starts one hour before it. When that file is missing, the
 * latest instead, but only if it was cut off before the delivery.
 */
export async function fetchForDelivery(
  base: string,
  paperId: string,
  delivery: number,
  cutoffOf: (json: unknown) => number | null,
  fetchImpl: Fetcher = fetch,
  hasNetwork: NetworkCheck = deviceHasNetwork,
): Promise<FetchedJson> {
  const hourly = await fetchJson(
    `${base}/papers/${paperId}/hours/${readerHour(delivery)}Z.json`,
    fetchImpl,
    hasNetwork,
  );
  if (hourly.kind !== "failed" || hourly.missing !== true) {
    return hourly;
  }
  const latest = await fetchJson(`${base}/papers/${paperId}/latest.json`, fetchImpl, hasNetwork);
  if (latest.kind !== "fetched") {
    return latest;
  }
  const cutoff = cutoffOf(latest.json);
  if (cutoff !== null && cutoff >= delivery) {
    return {
      kind: "failed",
      reason: `${hourly.reason}, and the latest was cut off after the delivery at ${new Date(delivery).toISOString()}`,
    };
  }
  return latest;
}

/** An Edition's cutoff, or null when it is not an Edition the app can read. */
export function editionCutoff(json: unknown): number | null {
  const parsed = parseEditionBundle(json);
  return parsed.ok ? parsed.bundle.edition.cutoff : null;
}

/**
 * Where the reader's Edition of a Paper comes from: papers/<id>/hours/<hour>Z.json under
 * EXPO_PUBLIC_EDITIONS_URL (pnpm edition:serve in development), for the delivery asked for. Without one, a
 * development build prints the made-up fixture Edition for its Paper, the others have not arrived, and a
 * release build has no Edition.
 */
export function editionSource(
  paperId: string,
  base: string | null = editionsBase(),
  isDevelopment: boolean = __DEV__,
): (delivery: number) => Promise<FetchedJson> {
  if (base !== null) {
    return (delivery) => fetchForDelivery(base, paperId, delivery, editionCutoff);
  }
  if (isDevelopment) {
    return async () =>
      paperId === fixturePaperId
        ? { kind: "fetched", json: fixtureBundle }
        : { kind: "offline", cause: `The fixture has no Edition of ${paperId}` };
  }
  return async () => ({ kind: "failed", reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build" });
}
