import fixtureBundle from "@masthead/core/fixtures/EditionBundle.json";

/** What asking for today's Edition came to, before the bundle is checked. */
export type FetchedEdition =
  | { kind: "fetched"; json: unknown }
  /** The request never reached a server: the reader is offline. */
  | { kind: "offline"; cause: unknown }
  /** A server answered, but not with an Edition. */
  | { kind: "failed"; reason: string };

/** The one form of fetch this needs, so a test can stand in for it. */
export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

export async function fetchEditionJson(url: string, fetchImpl: Fetcher = fetch): Promise<FetchedEdition> {
  let response: Response;
  try {
    response = await fetchImpl(url, { headers: { accept: "application/json" } });
  } catch (cause) {
    return { kind: "offline", cause };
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
