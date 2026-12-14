import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it, mock } from "node:test";

import { createEditionServer } from "./Server.ts";

describe("the development Edition server", () => {
  let dir: string;
  let latest: string;
  let server: Server;
  let base: string;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "masthead-edition-"));
    latest = join(dir, "latest.json");
    server = createEditionServer(latest);
    await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
    base = `http://localhost:${(server.address() as AddressInfo).port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    await rm(dir, { recursive: true, force: true });
  });

  it("says how to build an Edition when there is none yet", async () => {
    const response = await fetch(`${base}/edition.json`);
    assert.equal(response.status, 404);
    assert.match(await response.text(), /run pnpm edition --paper masthead-daily/);
  });

  it("serves the latest bundle, uncached", async () => {
    await writeFile(latest, '{"version":1}\n');
    const response = await fetch(`${base}/edition.json`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { version: 1 });
  });

  it("serves nothing else", async () => {
    assert.equal((await fetch(`${base}/`)).status, 404);
    assert.equal((await fetch(`${base}/edition.json`, { method: "POST" })).status, 404);
  });

  it("logs and reports a bundle it cannot read", async () => {
    await rm(latest);
    await mkdir(latest);
    const logged = mock.method(console, "error", () => undefined);
    const response = await fetch(`${base}/edition.json`);
    assert.equal(response.status, 500);
    assert.equal(logged.mock.callCount(), 1);
    logged.mock.restore();
  });
});
