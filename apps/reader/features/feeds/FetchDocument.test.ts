import { describe, expect, it, jest } from "@jest/globals";

import type { Fetcher } from "../edition/EditionSource";
import { documentLimits, fetchDocument, type FetchedDocument } from "./FetchDocument";

const url = "https://courier.example/feed";
const limits = { ...documentLimits, timeoutMs: 200 };

function answering(...responses: Response[]): jest.Mock<Fetcher> {
  const queue = [...responses];
  return jest.fn<Fetcher>(async () => queue.shift() ?? new Response("too many requests asked"));
}

function redirect(location: string, status = 302): Response {
  return new Response(null, { status, headers: { location } });
}

function asked(fetchImpl: Fetcher, address = url): Promise<FetchedDocument> {
  return fetchDocument(address, { limits, userAgent: "Slowpaper/1.0", declinedSites: ["stopped.example"], fetchImpl });
}

describe("fetchDocument", () => {
  it("gives the document, asked for with the app's name and without cookies", async () => {
    const fetchImpl = answering(new Response("<rss/>"));
    expect(await asked(fetchImpl)).toEqual({ kind: "fetched", url, body: "<rss/>" });
    const [address, init] = fetchImpl.mock.calls[0] ?? [];
    expect(address).toBe(url);
    expect(init).toMatchObject({
      credentials: "omit",
      redirect: "manual",
      headers: { "user-agent": "Slowpaper/1.0", "accept-language": "*" },
    });
  });

  it.each<[string, () => Response]>([
    ["the document is read", () => new Response("<rss/>")],
    ["it redirects", () => redirect("https://feeds.courier.example/news")],
    ["it is gone", () => new Response("x", { status: 404 })],
    ["it fails", () => new Response("x", { status: 500 })],
    ["it is too large", () => new Response("x".repeat(limits.maxBytes + 1))],
  ])("lets go of the request once %s, so that nothing more arrives", async (_what, response) => {
    const signals: (AbortSignal | null | undefined)[] = [];
    const queue = [response(), new Response("<rss/>")];
    await asked(async (_url, init) => {
      signals.push(init.signal);
      return queue.shift() ?? new Response("");
    });
    expect(signals.length).toBeGreaterThan(0);
    expect(signals.every((signal) => signal?.aborted)).toBe(true);
  });

  it("uses the start of a larger page where that is enough, and lets go of the rest", async () => {
    let signal: AbortSignal | null | undefined;
    const answer = await fetchDocument(url, {
      limits: { ...limits, maxBytes: 5, cutsLarger: true },
      userAgent: "Slowpaper/1.0",
      declinedSites: [],
      fetchImpl: async (_url, init) => {
        signal = init.signal;
        const parts = ["<title>", "Tides", "</title>"].map((part) => new TextEncoder().encode(part));
        return new Response(
          new ReadableStream({
            pull: (controller) => {
              const part = parts.shift();
              return part === undefined ? controller.close() : controller.enqueue(part);
            },
          }),
        );
      },
    });
    expect(answer).toEqual({ kind: "fetched", url, body: "<title>" });
    expect(signal?.aborted).toBe(true);
  });

  it("follows a redirect by https and says where it ended and what led there", async () => {
    const fetchImpl = answering(redirect("http://feeds.courier.example/news", 308), new Response("<rss/>"));
    expect(await asked(fetchImpl)).toEqual({
      kind: "fetched",
      url: "https://feeds.courier.example/news",
      body: "<rss/>",
      through: [url],
    });
    expect(fetchImpl.mock.calls.map(([address]) => address)).toEqual([url, "https://feeds.courier.example/news"]);
  });

  it.each(["https://192.168.1.1/reboot", "http://router.local/", "file:///etc/passwd", "javascript:alert(1)"])(
    "never asks %s, also when a feed redirects there",
    async (location) => {
      const fetchImpl = answering(redirect(location));
      expect(await asked(fetchImpl)).toMatchObject({ kind: "refused" });
      expect(fetchImpl).toHaveBeenCalledTimes(1);

      const direct = answering();
      expect(await asked(direct, location)).toMatchObject({ kind: "refused" });
      expect(direct).not.toHaveBeenCalled();
    },
  );

  it("never asks a site that asked us to stop, also when another leads there", async () => {
    const fetchImpl = answering(redirect("https://www.stopped.example/feed"));
    expect(await asked(fetchImpl)).toMatchObject({ kind: "declined" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const direct = answering();
    expect(await asked(direct, "https://stopped.example/feed")).toMatchObject({ kind: "declined" });
    expect(direct).not.toHaveBeenCalled();
  });

  it("lets go of the request when its answer is no longer needed", async () => {
    const paper = new AbortController();
    let request: AbortSignal | null | undefined;
    const fetchImpl: Fetcher = (_url, init) => {
      request = init.signal;
      return new Promise(() => undefined);
    };
    const options = { limits, userAgent: "Slowpaper/1.0", declinedSites: [], signal: paper.signal, fetchImpl };
    const answer = fetchDocument(url, options);
    paper.abort();
    expect(await answer).toEqual({ kind: "unreachable", reason: "did not answer before the app stopped waiting" });
    expect(request?.aborted).toBe(true);
  });

  it("asks nothing when the app had stopped waiting before it began", async () => {
    const stopped = AbortSignal.abort();
    const signals: (AbortSignal | null | undefined)[] = [];
    const fetchImpl: Fetcher = (_url, init) => {
      signals.push(init.signal);
      return new Promise(() => undefined);
    };
    const options = { limits, userAgent: "Slowpaper/1.0", declinedSites: [], signal: stopped, fetchImpl };
    expect(await fetchDocument(url, options)).toMatchObject({ kind: "unreachable" });
    expect(signals).toEqual([]);
  });

  it("asks nobody more when a redirect comes after the time is over", async () => {
    let answerLate: (response: Response) => void = () => undefined;
    const fetchImpl = jest.fn<Fetcher>(() => new Promise((resolve) => (answerLate = resolve)));
    await asked(fetchImpl);
    answerLate(redirect("https://feeds.courier.example/news"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("stops after five redirects", async () => {
    const fetchImpl = jest.fn<Fetcher>(async (address) => redirect(`${address}/again`));
    expect(await asked(fetchImpl)).toEqual({ kind: "unusable", reason: "redirects more than 5 times" });
    expect(fetchImpl).toHaveBeenCalledTimes(6);
  });

  it("gives up on a document as soon as it is too large, whatever size it claims", async () => {
    const chunk = new Uint8Array(64 * 1024);
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += chunk.byteLength;
        controller.enqueue(chunk);
      },
    });
    const answer = await asked(answering(new Response(endless, { headers: { "content-length": "10" } })));
    expect(answer).toMatchObject({ kind: "unusable" });
    expect(sent).toBeLessThan(limits.maxBytes + 5 * chunk.byteLength);
  });

  it.each([404, 410])("says a feed is gone after a %s", async (status) => {
    expect(await asked(answering(new Response("", { status })))).toEqual({
      kind: "gone",
      reason: `answered ${status}`,
    });
  });

  it.each([403, 500, 503])("says a site answered with a %s", async (status) => {
    expect(await asked(answering(new Response("", { status })))).toMatchObject({ kind: "unusable" });
  });

  it("gives up on a site that doesn't answer, or stalls halfway, and lets go of the request", async () => {
    let signal: AbortSignal | null | undefined;
    const silent: Fetcher = (_url, init) => {
      signal = init.signal;
      return new Promise(() => undefined);
    };
    expect(await asked(silent)).toEqual({ kind: "unreachable", reason: "did not answer within 200 ms" });
    expect(signal?.aborted).toBe(true);
    const stalled = new ReadableStream<Uint8Array>({ start: (controller) => controller.enqueue(new Uint8Array(5)) });
    expect(await asked(answering(new Response(stalled)))).toMatchObject({ kind: "unreachable" });
  });

  it("says when a site can't be reached", async () => {
    const failing: Fetcher = async () => {
      throw new TypeError("Network request failed");
    };
    expect(await asked(failing)).toEqual({
      kind: "unreachable",
      reason: "could not be reached: TypeError: Network request failed",
    });
  });

  it("reads the letters the site or the document says it used", async () => {
    // "İşçi" in the Turkish letters of older sites.
    const turkish = new Uint8Array([0xdd, 0xfe, 0xe7, 0x69]);
    const byHeader = new Response(turkish, { headers: { "content-type": "text/xml; charset=windows-1254" } });
    expect(await asked(answering(byHeader))).toMatchObject({ body: "İşçi" });
    for (const start of [`<?xml version="1.0" encoding="iso-8859-9"?>`, '<html><meta charset="windows-1254">']) {
      const document = new Uint8Array([...start].map((letter) => letter.charCodeAt(0)).concat([...turkish]));
      expect(await asked(answering(new Response(document)))).toMatchObject({ body: `${start}İşçi` });
    }
  });

  it("says so, instead of printing wrong letters, when the phone doesn't know them", async () => {
    const response = new Response("x", { headers: { "content-type": "text/xml; charset=klingon" } });
    expect(await asked(answering(response))).toEqual({
      kind: "unusable",
      reason: "is written in klingon, which this phone can't read",
    });
  });
});
