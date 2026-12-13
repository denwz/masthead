import { imageSize } from "image-size";

import { userAgent } from "./FetchFeed.ts";

/** Image headers sit in the first bytes; 64 KB covers JPEGs with large metadata blocks. */
const headBytes = 64 * 1024;
const probeTimeoutMs = 10_000;

export type ImageProbe = (imageUrl: string) => Promise<number | null>;

async function readHead(response: Response): Promise<Uint8Array> {
  if (response.body === null) {
    return new Uint8Array();
  }
  const reader = response.body.getReader();
  const head = new Uint8Array(headBytes);
  let length = 0;
  for (let read = await reader.read(); !read.done && length < headBytes; read = await reader.read()) {
    const take = read.value.subarray(0, headBytes - length);
    head.set(take, length);
    length += take.byteLength;
  }
  await reader.cancel();
  return head.subarray(0, length);
}

/**
 * Reads an image's width from its first bytes with a Range request. Null when the image cannot be
 * fetched or its format read; the report counts those as unread samples, not as narrow images.
 */
export const probeImageWidth: ImageProbe = async (imageUrl) => {
  try {
    const response = await fetch(imageUrl, {
      headers: { "user-agent": userAgent, range: `bytes=0-${headBytes - 1}` },
      signal: AbortSignal.timeout(probeTimeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return null;
    }
    return imageSize(await readHead(response)).width ?? null;
  } catch {
    return null;
  }
};
