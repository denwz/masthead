import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it, mock } from "node:test";

import { folderStorage, type FolderStorage } from "./FolderStorage.ts";
import { createEditionServer } from "./Server.ts";
import type { EditionStorage } from "./Storage.ts";

async function listen(storage: EditionStorage): Promise<{ server: Server; base: string }> {
  const server = createEditionServer(storage, "morning-brief");
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
  return { server, base: `http://localhost:${(server.address() as AddressInfo).port}` };
}

async function close(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}

describe("the development Edition server", () => {
  let dir: string;
  let storage: FolderStorage;
  let server: Server;
  let base: string;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "slowpaper-edition-"));
    storage = folderStorage(dir);
    ({ server, base } = await listen(storage));
  });

  after(async () => {
    await close(server);
    await rm(dir, { recursive: true, force: true });
  });

  it("says how to build an Edition when there is none yet", async () => {
    const response = await fetch(`${base}/edition.json`);
    assert.equal(response.status, 404);
    assert.match(await response.text(), /pnpm edition --paper morning-brief/);
  });

  it("serves a Paper's latest, dated and hourly Editions, full texts and the shelf, uncached, and the default Paper's at /edition.json", async () => {
    const options = { cacheControl: "public, max-age=60", overwrite: true };
    await storage.put("papers/morning-brief/latest.json", '{"version":1}\n', options);
    await storage.put("papers/morning-brief/editions/2027-01-10.json", '{"version":2}\n', options);
    await storage.put("papers/shelf.json", '{"version":3}\n', options);
    await storage.put("papers/site-lists.json", '{"version":6}\n', options);
    await storage.put("papers/pool/hours/2027-01-10T05Z.json", '{"version":4}\n', options);
    await storage.put("papers/full-texts/2027-01-10T05Z-pool.json", '{"version":5}\n', options);

    for (const [path, version] of [
      ["/edition.json", 1],
      ["/papers/morning-brief/latest.json", 1],
      ["/papers/morning-brief/editions/2027-01-10.json", 2],
      ["/papers/shelf.json", 3],
      ["/papers/site-lists.json", 6],
      ["/papers/pool/hours/2027-01-10T05Z.json", 4],
      ["/papers/full-texts/2027-01-10T05Z-pool.json", 5],
    ] as const) {
      const response = await fetch(`${base}${path}`);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.deepEqual(await response.json(), { version });
    }
  });

  it("serves nothing else", async () => {
    assert.equal((await fetch(`${base}/`)).status, 404);
    assert.equal((await fetch(`${base}/papers/../secrets.json`)).status, 404);
    assert.equal((await fetch(`${base}/papers/morning-brief/latest.json.cache-control`)).status, 404);
    assert.equal((await fetch(`${base}/edition.json`, { method: "POST" })).status, 404);
  });

  it("logs and reports an Edition it cannot read", async () => {
    const broken: EditionStorage = {
      description: "a broken store",
      put: async () => "written",
      get: async () => {
        throw new Error("disk error");
      },
      list: async () => [],
      remove: async () => undefined,
    };
    const running = await listen(broken);
    const logged = mock.method(console, "error", () => undefined);
    const response = await fetch(`${running.base}/edition.json`);
    assert.equal(response.status, 500);
    assert.equal(logged.mock.callCount(), 1);
    logged.mock.restore();
    await close(running.server);
  });
});
