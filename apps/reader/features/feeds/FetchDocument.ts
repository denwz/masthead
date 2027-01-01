import { isDeclined } from "@slowpaper/core";

import type { Fetcher } from "../edition/EditionSource";
import { askableUrl } from "./PublicAddress";

export type FetchLimits = {
  timeoutMs: number;
  maxBytes: number;
  maxRedirects: number;
  /** Uses what arrived of a larger document, for a page whose start is enough. Otherwise it is refused. */
  cutsLarger?: boolean;
  /** Asks the phone's system to keep no copy of the answer, as it may do by itself. */
  keepsNoCopy?: boolean;
};

/** What a feed or page may cost the reader's phone (docs/specs/017-add-your-own-sources.md, item 9). */
export const documentLimits = { maxBytes: 2 * 1024 * 1024, maxRedirects: 5 };

export type FetchedDocument =
  /** `url` is where the document was found, and `through` the addresses that led there, if any did. */
  | { kind: "fetched"; url: string; body: string; through?: string[] }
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
  const prolog = String.fromCharCode(...start.subarray(0, 1024));
  return (
    /<\?xml[^>]*encoding=["']([\w-]+)/i.exec(prolog)?.[1] ??
    /<meta\b[^<>]*\bcharset=["']?([\w-]+)/i.exec(prolog)?.[1] ??
    "utf-8"
  );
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

/** The body, no longer read as soon as it is larger than allowed, whatever size the site announced. */
async function bytesOf(response: Response, { maxBytes, cutsLarger }: FetchLimits): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (
    let read = await reader?.read();
    read !== undefined && !read.done && size <= maxBytes;
    read = await reader?.read()
  ) {
    size += read.value.byteLength;
    if (size > maxBytes && cutsLarger !== true) {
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

type Answer = FetchedDocument | { kind: "redirect"; to: string };

/** Asks one address. Redirects are followed by hand, so that each address is checked before the phone asks it. */
async function askOnce(
  url: string,
  { limits, userAgent, fetchImpl = fetch }: FetchOptions,
  signal: AbortSignal,
): Promise<Answer> {
  // The site learns the app's name and version, and not the reader's language, which the phone adds by itself.
  const headers = {
    "user-agent": userAgent,
    "accept-language": "*",
    ...(limits.keepsNoCopy === true ? { "cache-control": "no-store" } : {}),
  };
  const response = await fetchImpl(url, { headers, credentials: "omit", redirect: "manual", signal });
  const location = response.headers.get("location");
  if (response.status >= 300 && response.status < 400 && location !== null) {
    return { kind: "redirect", to: location };
  }
  if (!response.ok) {
    const kind = response.status === 404 || response.status === 410 ? "gone" : "unusable";
    return { kind, reason: `answered ${response.status}` };
  }
  const bytes = await bytesOf(response, limits);
  return { kind: "fetched", url, body: decoded(bytes, response.headers.get("content-type")) };
}

async function request(address: string, options: FetchOptions, signal: AbortSignal): Promise<FetchedDocument> {
  const { limits, declinedSites } = options;
  let url = askableUrl(address);
  const through: string[] = [];
  for (let redirects = 0; redirects <= limits.maxRedirects; redirects += 1) {
    if (url === null) {
      return { kind: "refused", reason: "leads to an address that is not https, or not on the open internet" };
    }
    if (isDeclined(url, declinedSites)) {
      return { kind: "declined", reason: "belongs to a publisher who asked us to stop" };
    }
    // A redirect may arrive when the time is already over.
    if (signal.aborted) {
      return { kind: "unreachable", reason: "did not answer in time" };
    }
    const controller = new AbortController();
    const letGo = (): void => controller.abort();
    signal.addEventListener("abort", letGo);
    let answer: Answer;
    try {
      answer = await askOnce(url, options, controller.signal);
    } finally {
      // Whatever came of it: a body the app stops reading would otherwise go on arriving, whatever its size.
      letGo();
      signal.removeEventListener("abort", letGo);
    }
    if (answer.kind !== "redirect") {
      return answer.kind === "fetched" && through.length > 0 ? { ...answer, through } : answer;
    }
    through.push(url);
    url = askableUrl(answer.to, url);
  }
  return { kind: "unusable", reason: `redirects more than ${limits.maxRedirects} times` };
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
  const noLongerNeeded = (): void => giveUp("did not answer before the app stopped waiting");
  signal?.addEventListener("abort", noLongerNeeded);
  if (signal?.aborted) {
    noLongerNeeded();
  }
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
