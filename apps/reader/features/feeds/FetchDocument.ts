import { isDeclined } from "@slowpaper/core";

import type { Fetcher } from "../edition/EditionSource";
import { askableUrl } from "./PublicAddress";

export type FetchLimits = { timeoutMs: number; maxBytes: number; maxRedirects: number };

/** What a feed or page may cost the reader's phone (docs/specs/017-add-your-own-sources.md, item 9). */
export const documentLimits = { maxBytes: 2 * 1024 * 1024, maxRedirects: 5 };

export type FetchedDocument =
  /** `url` is where the document was found, after any redirects. */
  | { kind: "fetched"; url: string; body: string }
  /** The site says there is nothing at this address, or no longer. */
  | { kind: "gone"; reason: string }
  /** The address, or one it leads to, is not one the phone may ask. */
  | { kind: "refused"; reason: string }
  /** The publisher asked us to stop (item 10). */
  | { kind: "declined"; reason: string }
  /** The site answered with something the phone can't use. */
  | { kind: "unusable"; reason: string }
  /** No answer in time, or none at all. */
  | { kind: "unreachable"; reason: string };

/** An answer that can't become a document, thrown to leave the request from wherever it is found out. */
class Refusal extends Error {
  constructor(readonly outcome: Exclude<FetchedDocument, { kind: "fetched" }>) {
    super(outcome.reason);
  }
}

function charsetOf(contentType: string | null, start: Uint8Array): string {
  const declared = /charset="?([\w-]+)/i.exec(contentType ?? "")?.[1];
  if (declared !== undefined) {
    return declared;
  }
  const prolog = String.fromCharCode(...start.subarray(0, 200));
  return /<\?xml[^>]*encoding=["']([\w-]+)/i.exec(prolog)?.[1] ?? "utf-8";
}

/** The text in the letters the site says it used. A phone that doesn't know them says so, rather than guess. */
function decoded(bytes: Uint8Array, contentType: string | null): string {
  const charset = charsetOf(contentType, bytes);
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(charset);
  } catch {
    throw new Refusal({ kind: "unusable", reason: `is written in ${charset}, which this phone can't read` });
  }
  return decoder.decode(bytes);
}

/** The whole body, given up as soon as it is larger than allowed, whatever size the site announced. */
async function bytesOf(response: Response, maxBytes: number): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let read = await reader?.read(); read !== undefined && !read.done; read = await reader?.read()) {
    size += read.value.byteLength;
    if (size > maxBytes) {
      await reader?.cancel();
      throw new Refusal({ kind: "unusable", reason: `is larger than ${maxBytes} bytes` });
    }
    chunks.push(read.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export type FetchOptions = {
  limits: FetchLimits;
  userAgent: string;
  /** The sites that asked us to stop: never asked, also not after a redirect. */
  declinedSites: readonly string[];
  /** Gives up early, when the answer is no longer needed. */
  signal?: AbortSignal | undefined;
  fetchImpl?: Fetcher | undefined;
};

async function request(
  address: string,
  { limits: { maxBytes, maxRedirects }, userAgent, declinedSites, fetchImpl = fetch }: FetchOptions,
  signal: AbortSignal,
): Promise<FetchedDocument> {
  let url = askableUrl(address);
  for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
    if (url === null) {
      return { kind: "refused", reason: "leads to an address that is not https, or not on the open internet" };
    }
    if (isDeclined(url, declinedSites)) {
      return { kind: "declined", reason: "belongs to a publisher who asked us to stop" };
    }
    // Redirects are followed by hand, so that each address is checked before the phone asks it.
    const response = await fetchImpl(url, {
      headers: { "user-agent": userAgent },
      credentials: "omit",
      redirect: "manual",
      signal,
    });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location !== null) {
      await response.body?.cancel();
      url = askableUrl(location, url);
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      const kind = response.status === 404 || response.status === 410 ? "gone" : "unusable";
      return { kind, reason: `answered ${response.status}` };
    }
    const bytes = await bytesOf(response, maxBytes);
    return { kind: "fetched", url, body: decoded(bytes, response.headers.get("content-type")) };
  }
  return { kind: "unusable", reason: `redirects more than ${maxRedirects} times` };
}

/**
 * A feed or page of a site the reader added, asked for straight from the phone: only https on the open internet,
 * no cookies, and never more time, size or redirects than the limits. It doesn't throw.
 */
export async function fetchDocument(address: string, options: FetchOptions): Promise<FetchedDocument> {
  const { limits, signal } = options;
  const controller = new AbortController();
  let giveUp: (reason: string) => void = () => undefined;
  const givenUp = new Promise<FetchedDocument>((resolve) => {
    giveUp = (reason) => {
      controller.abort();
      resolve({ kind: "unreachable", reason });
    };
  });
  const timer = setTimeout(() => giveUp(`did not answer within ${limits.timeoutMs} ms`), limits.timeoutMs);
  const noLongerNeeded = (): void => giveUp("did not answer before the paper was printed");
  signal?.addEventListener("abort", noLongerNeeded);
  try {
    return await Promise.race([request(address, options, controller.signal), givenUp]);
  } catch (error) {
    return error instanceof Refusal
      ? error.outcome
      : { kind: "unreachable", reason: `could not be reached: ${String(error)}` };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", noLongerNeeded);
  }
}
