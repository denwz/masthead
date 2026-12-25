import { retryAfter } from "./Backoff.ts";

export const userAgent = "Slowpaper-FeedFetcher/0.1";

export type FetchLimits = {
  timeoutMs: number;
  maxBytes: number;
  maxRedirects: number;
};

export const politeLimits: FetchLimits = { timeoutMs: 15_000, maxBytes: 5 * 1024 * 1024, maxRedirects: 5 };

export type Validators = { etag: string | null; lastModified: string | null };

export type FetchResult =
  | {
      kind: "ok";
      status: number;
      body: string;
      validators: Validators;
      /** Where a 301 or 308 says the feed now lives. Logged for a person to act on, never applied. */
      movedTo: string | null;
    }
  | { kind: "not_modified"; status: 304 }
  | { kind: "retry_later"; status: number; until: Date | null }
  | { kind: "gone"; status: 410 }
  /** The status is null when no answer arrived, or only one that fetch can't read or follow. */
  | { kind: "error"; status: number | null; message: string };

const permanentRedirects = new Set([301, 308]);

function charsetOf(contentType: string | null, head: Uint8Array): string {
  const declared = contentType?.match(/charset="?([\w-]+)"?/i)?.[1];
  if (declared !== undefined) {
    return declared;
  }
  const prolog = new TextDecoder("latin1").decode(head.subarray(0, 200));
  return prolog.match(/<\?xml[^>]*encoding=["']([\w-]+)["']/i)?.[1] ?? "utf-8";
}

function decodeBody(bytes: Uint8Array, contentType: string | null): string {
  try {
    return new TextDecoder(charsetOf(contentType, bytes)).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

async function readCapped(response: Response, maxBytes: number): Promise<Uint8Array | null> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel();
    return null;
  }
  if (response.body === null) {
    return new Uint8Array();
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (let read = await reader.read(); !read.done; read = await reader.read()) {
    total += read.value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(read.value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

function describe(error: unknown): string {
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return "Timed out";
  }
  if (!(error instanceof Error)) {
    return String(error);
  }
  // fetch only says "fetch failed"; its cause says why, by code alone when several addresses were tried.
  const cause =
    error.cause instanceof Error ? error.cause.message || (error.cause as NodeJS.ErrnoException).code : null;
  return cause ? `${error.message}: ${cause}` : error.message;
}

/** One polite, conditional request for a feed, following at most a few redirects by hand. */
export async function fetchFeed(
  feedUrl: string,
  validators: Validators,
  { limits = politeLimits, now = new Date() }: { limits?: FetchLimits; now?: Date } = {},
): Promise<FetchResult> {
  const signal = AbortSignal.timeout(limits.timeoutMs);
  const headers: Record<string, string> = {
    "user-agent": userAgent,
    accept: "application/rss+xml, application/atom+xml, application/feed+json, application/xml;q=0.9, */*;q=0.8",
  };
  if (validators.etag !== null) {
    headers["if-none-match"] = validators.etag;
  }
  if (validators.lastModified !== null) {
    headers["if-modified-since"] = validators.lastModified;
  }

  let url = feedUrl;
  let movedTo: string | null = null;
  let status: number | null = null;
  try {
    for (let redirects = 0; ; redirects += 1) {
      status = null;
      const response = await fetch(url, { headers, redirect: "manual", signal });
      status = response.status;
      const location = response.headers.get("location");

      if (response.status >= 300 && response.status < 400 && response.status !== 304 && location !== null) {
        await response.body?.cancel();
        if (redirects >= limits.maxRedirects) {
          return { kind: "error", status: response.status, message: `More than ${limits.maxRedirects} redirects` };
        }
        url = new URL(location, url).toString();
        if (redirects === 0 && permanentRedirects.has(response.status)) {
          movedTo = url;
        }
        continue;
      }

      if (response.status === 304) {
        await response.body?.cancel();
        return { kind: "not_modified", status: 304 };
      }
      if (response.status === 410) {
        await response.body?.cancel();
        return { kind: "gone", status: 410 };
      }
      if (response.status === 429 || response.status === 503) {
        await response.body?.cancel();
        return {
          kind: "retry_later",
          status: response.status,
          until: retryAfter(response.headers.get("retry-after"), now),
        };
      }
      if (!response.ok) {
        await response.body?.cancel();
        return { kind: "error", status: response.status, message: `HTTP ${response.status}` };
      }

      const bytes = await readCapped(response, limits.maxBytes);
      if (bytes === null) {
        return { kind: "error", status: response.status, message: `Larger than ${limits.maxBytes} bytes` };
      }
      return {
        kind: "ok",
        status: response.status,
        body: decodeBody(bytes, response.headers.get("content-type")),
        validators: { etag: response.headers.get("etag"), lastModified: response.headers.get("last-modified") },
        movedTo,
      };
    }
  } catch (error) {
    return { kind: "error", status, message: describe(error) };
  }
}
