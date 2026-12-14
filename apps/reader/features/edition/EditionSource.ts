import fixtureBundle from "@masthead/core/fixtures/EditionBundle.json";
import NetInfo from "@react-native-community/netinfo";

/** What asking for today's Edition came to, before the bundle is checked. */
export type FetchedEdition =
  | { kind: "fetched"; json: unknown }
  /** The request failed and the device has no network: the reader is offline. */
  | { kind: "offline"; cause: unknown }
  /** No Edition came back, though the device has a network: a slow or failing server, or a bad answer. */
  | { kind: "failed"; reason: string };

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

export async function fetchEditionJson(
  url: string,
  fetchImpl: Fetcher = fetch,
  hasNetwork: NetworkCheck = deviceHasNetwork,
  timeoutMs: number = editionFetchTimeoutMs,
): Promise<FetchedEdition> {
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
    return { kind: "failed", reason: `${url} answered ${response.status}` };
  }
  try {
    return { kind: "fetched", json: await response.json() };
  } catch (cause) {
    return { kind: "failed", reason: `${url} did not send JSON: ${String(cause)}` };
  }
}

/**
 * Where today's Edition comes from: EXPO_PUBLIC_EDITION_URL (pnpm edition:serve in development). Without
 * one, a development build prints the made-up fixture Edition and a release build has no Edition.
 */
export function editionSource(
  url: string | undefined = process.env.EXPO_PUBLIC_EDITION_URL,
  isDevelopment: boolean = __DEV__,
): () => Promise<FetchedEdition> {
  if (url !== undefined && url.length > 0) {
    return () => fetchEditionJson(url);
  }
  if (isDevelopment) {
    return async () => ({ kind: "fetched", json: fixtureBundle });
  }
  return async () => ({ kind: "failed", reason: "EXPO_PUBLIC_EDITION_URL was not set for this build" });
}
