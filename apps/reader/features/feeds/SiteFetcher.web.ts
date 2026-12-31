import type { Fetcher } from "../edition/EditionSource";
import { documentLimits } from "./FetchDocument";

type ButtonAnswer = { status: number; headers: Record<string, string>; body: string } | { failed: string };

/** Whether the Slowpaper button is in this browser: it marks the page before the app starts (button/bridge.js). */
export const hasButton = (): boolean => document.documentElement.dataset.slowpaperButton !== undefined;

function askButton(url: string, signal: AbortSignal | null | undefined): Promise<Response> {
  const { port1: ours, port2: buttons } = new MessageChannel();
  return new Promise<Response>((resolve, reject) => {
    signal?.addEventListener("abort", () => reject(signal.reason as Error));
    ours.onmessage = ({ data }: MessageEvent<ButtonAnswer>) => {
      if ("failed" in data) {
        reject(new Error(data.failed));
        return;
      }
      const bytes = Uint8Array.from(atob(data.body), (letter) => letter.charCodeAt(0));
      const { status, headers } = data;
      resolve(new Response(bytes.length === 0 ? null : bytes, { status, headers }));
    };
    window.postMessage({ slowpaperAsks: { url, maxBytes: documentLimits.maxBytes } }, location.origin, [buttons]);
  }).finally(() => ours.close());
}

/**
 * Asks a site through the Slowpaper button, because a browser lets a website read few other sites by itself
 * (docs/specs/025-the-paper-in-a-browser.md, item 2). Without the button it asks those few.
 */
export const siteFetcher: Fetcher = (url, init) => (hasButton() ? askButton(url, init.signal) : fetch(url, init));
