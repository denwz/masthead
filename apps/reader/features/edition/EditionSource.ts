import { parseEditionBundle, readerHour, standsIn } from "@slowpaper/core";

import { deviceHasNetwork, type NetworkCheck } from "../app-shell/Network";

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

/** Past this the saved Edition shows instead: five seconds to the first story (tenet 4). */
export const editionFetchTimeoutMs = 5_000;

/** Supabase Storage answers a missing public object with 400 and the 404 in its body. */
function saysNotFound(text: string): boolean {
  try {
    const body: unknown = JSON.parse(text);
    return typeof body === "object" && body !== null && "statusCode" in body && String(body.statusCode) === "404";
  } catch {
    // Not JSON: the status alone says what went wrong.
    return false;
  }
}

type Answer = { response: Response; text: string };

/** The whole answer, not only its start, so a download that stalls halfway runs out of time too. */
async function wholeAnswer(url: string, fetchImpl: Fetcher, signal: AbortSignal): Promise<Answer> {
  const response = await fetchImpl(url, {
    headers: { accept: "application/json" },
    // No cookie is sent, and none the server sets is kept (spec 005, "Private").
    credentials: "omit",
    signal,
  });
  return { response, text: await response.text() };
}

export async function fetchJson(
  url: string,
  fetchImpl: Fetcher = fetch,
  hasNetwork: NetworkCheck = deviceHasNetwork,
  timeoutMs: number = editionFetchTimeoutMs,
): Promise<FetchedJson> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeUp = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("Out of time"));
    }, timeoutMs);
  });
  let answer: Answer;
  try {
    answer = await Promise.race([wholeAnswer(url, fetchImpl, controller.signal), timeUp]);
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
  const { response, text } = answer;
  if (!response.ok) {
    const missing = response.status === 404 || saysNotFound(text);
    return { kind: "failed", reason: `${url} answered ${response.status}`, ...(missing ? { missing } : {}) };
  }
  try {
    return { kind: "fetched", json: JSON.parse(text) };
  } catch (cause) {
    return { kind: "failed", reason: `${url} did not send JSON: ${String(cause)}` };
  }
}

/** The base address Editions are published under, without its trailing slash; null when the build has none. */
export function editionsBase(base: string | undefined = process.env.EXPO_PUBLIC_EDITIONS_URL): string | null {
  return base === undefined || base.length === 0 ? null : base.replace(/\/+$/, "");
}

const hourMs = 60 * 60 * 1000;

/** How many of the hours before a missing one may take its place (spec 010, decision 21). */
const earlierHours = 6;

/**
 * The reader's Edition of a Paper, or the reader's story pool, for a delivery (docs/specs/010-your-morning.md,
 * item 4): the hourly file of the UTC hour that starts one hour before it. When that file is missing, the
 * latest instead, but only if it was cut off before the delivery; otherwise the newest of the six hours before.
 * A reader with papers on a few days a week can come back when that hour's file has been deleted. The latest stands in
 * for it then (docs/specs/021-your-whole-morning.md, step 3). The time limit covers all of these together.
 */
export async function fetchForDelivery(
  base: string,
  paperId: string,
  delivery: number,
  cutoffOf: (json: unknown) => number | null,
  fetchImpl: Fetcher = fetch,
  hasNetwork: NetworkCheck = deviceHasNetwork,
): Promise<FetchedJson> {
  const startedAt = performance.now();
  const fetchFile = (file: string): Promise<FetchedJson> => {
    const timeLeftMs = Math.max(0, Math.round(editionFetchTimeoutMs - (performance.now() - startedAt)));
    return fetchJson(`${base}/papers/${paperId}/${file}.json`, fetchImpl, hasNetwork, timeLeftMs);
  };
  const fetchHour = (hoursBack: number): Promise<FetchedJson> =>
    fetchFile(`hours/${readerHour(delivery - hoursBack * hourMs)}Z`);

  const hourly = await fetchHour(0);
  if (hourly.kind !== "failed" || hourly.missing !== true) {
    return hourly;
  }
  const latest = await fetchFile("latest");
  if (latest.kind !== "fetched") {
    return latest;
  }
  const cutoff = cutoffOf(latest.json);
  if (cutoff === null || cutoff < delivery || standsIn(cutoff, delivery)) {
    return latest;
  }
  for (let hoursBack = 1; hoursBack <= earlierHours; hoursBack += 1) {
    const earlier = await fetchHour(hoursBack);
    if (earlier.kind !== "failed" || earlier.missing !== true) {
      return earlier;
    }
  }
  return {
    kind: "failed",
    reason: `${hourly.reason}, the latest was cut off after the delivery at ${new Date(delivery).toISOString()}, and the ${earlierHours} hours before are missing too`,
  };
}

/** The newest file of a Paper, or of the story pool, whatever the reader's delivery time. */
export function fetchLatest(
  base: string,
  paperId: string,
  fetchImpl: Fetcher = fetch,
  hasNetwork: NetworkCheck = deviceHasNetwork,
): Promise<FetchedJson> {
  return fetchJson(`${base}/papers/${paperId}/latest.json`, fetchImpl, hasNetwork);
}

/** Full texts come after the paper and nobody waits for them, so a slow connection gets time to bring them. */
export const textsFetchTimeoutMs = 60_000;

/** Where an Edition's full texts come from: its `textsPath` under the same base (spec 014, item 5). */
export function textsSource(
  base: string | null = editionsBase(),
  isDevelopment: boolean = __DEV__,
): (textsPath: string) => Promise<FetchedJson> {
  if (base !== null) {
    return (textsPath) => fetchJson(`${base}/${textsPath}`, fetch, deviceHasNetwork, textsFetchTimeoutMs);
  }
  // __DEV__ is written out so that a release build leaves the fixture out of its bundle.
  if (__DEV__ && isDevelopment) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- an import would put it in every build
    const { fetchFixtureTexts } = require("./EditionFixture") as typeof import("./EditionFixture");
    return async () => fetchFixtureTexts();
  }
  return async () => ({ kind: "failed", reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build" });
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
  // __DEV__ is written out so that a release build leaves the fixture out of its bundle.
  if (__DEV__ && isDevelopment) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- an import would put it in every build
    const { fixtureEdition } = require("./EditionFixture") as typeof import("./EditionFixture");
    return async () => fixtureEdition(paperId);
  }
  return async () => ({ kind: "failed", reason: "EXPO_PUBLIC_EDITIONS_URL was not set for this build" });
}
