import assert from "node:assert/strict";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";

import { probeImageWidth } from "./ImageProbe.ts";

/** The start of a PNG: signature and IHDR chunk, enough for its dimensions. */
function pngHead(width: number, height: number): Buffer {
  const ihdr = Buffer.alloc(25);
  ihdr.writeUInt32BE(13, 0);
  ihdr.write("IHDR", 4, "ascii");
  ihdr.writeUInt32BE(width, 8);
  ihdr.writeUInt32BE(height, 12);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ihdr, Buffer.alloc(200_000)]);
}

describe("image probe", () => {
  let server: Server;
  let origin: string;
  let lastHeaders: IncomingHttpHeaders = {};

  before(async () => {
    server = createServer((request, response) => {
      lastHeaders = request.headers;
      if (request.url === "/wide.png") {
        response.writeHead(206, { "content-type": "image/png" }).end(pngHead(1200, 800));
        return;
      }
      if (request.url === "/not-an-image") {
        response.writeHead(200, { "content-type": "text/html" }).end("<html></html>");
        return;
      }
      response.writeHead(404).end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("reads the width from the first bytes, asking only for those", async () => {
    assert.equal(await probeImageWidth(`${origin}/wide.png`), 1200);
    assert.equal(lastHeaders.range, "bytes=0-65535");
    assert.equal(lastHeaders["user-agent"], "Slowpaper-FeedFetcher/0.1");
  });

  it("gives null for a missing image or one it cannot read", async () => {
    assert.equal(await probeImageWidth(`${origin}/missing.png`), null);
    assert.equal(await probeImageWidth(`${origin}/not-an-image`), null);
  });
});
