import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { type Fetcher, supabaseStorage } from "./SupabaseStorage.ts";

type Call = { url: string; init: RequestInit };

function stub(...responses: Response[]): { fetchImpl: Fetcher; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: Fetcher = async (url, init) => {
    calls.push({ url, init });
    const next = responses.shift();
    assert.ok(next, `unexpected request to ${url}`);
    return next;
  };
  return { fetchImpl, calls };
}

const config = { url: "https://abcd.supabase.co/", bucket: "editions", key: "service-key" };

describe("Supabase storage", () => {
  it("uploads with the key, the Cache-Control and no upsert for a dated Edition", async () => {
    const { fetchImpl, calls } = stub(new Response("{}", { status: 200 }));
    const storage = supabaseStorage(config, fetchImpl);
    const result = await storage.put("papers/p/editions/2027-01-10.json", "{}\n", {
      cacheControl: "public, max-age=31536000, immutable",
      overwrite: false,
    });
    assert.equal(result, "written");
    assert.equal(
      calls[0]?.url,
      "https://abcd.supabase.co/storage/v1/object/editions/papers/p/editions/2027-01-10.json",
    );
    assert.equal(calls[0]?.init.method, "POST");
    assert.deepEqual(calls[0]?.init.headers, {
      authorization: "Bearer service-key",
      apikey: "service-key",
      "content-type": "application/json",
      "cache-control": "public, max-age=31536000, immutable",
      "x-upsert": "false",
    });
    assert.equal(calls[0]?.init.body, "{}\n");
    assert.equal(storage.description.includes("service-key"), false);
  });

  it("says an object exists when Supabase reports a duplicate, as a 409 or inside a 400", async () => {
    const { fetchImpl } = stub(
      new Response("", { status: 409 }),
      new Response('{"statusCode":"409","error":"Duplicate"}', { status: 400 }),
    );
    const storage = supabaseStorage(config, fetchImpl);
    const options = { cacheControl: "x", overwrite: false };
    assert.equal(await storage.put("a.json", "{}", options), "exists");
    assert.equal(await storage.put("a.json", "{}", options), "exists");
  });

  it("upserts the latest Edition, and fails on anything else", async () => {
    const { fetchImpl, calls } = stub(new Response("bad gateway", { status: 502 }), new Response("", { status: 409 }));
    const storage = supabaseStorage(config, fetchImpl);
    await assert.rejects(
      storage.put("latest.json", "{}", { cacheControl: "x", overwrite: true }),
      /failed with 502: bad gateway/,
    );
    assert.equal((calls[0]?.init.headers as Record<string, string>)["x-upsert"], "true");
    await assert.rejects(storage.put("latest.json", "{}", { cacheControl: "x", overwrite: true }), /failed with 409/);
  });

  it("reads an object with the key, and gives null for one that is not there", async () => {
    const { fetchImpl, calls } = stub(
      new Response('{"version":1}', { status: 200 }),
      new Response('{"statusCode":"404","error":"not_found"}', { status: 400 }),
      new Response("", { status: 404 }),
      new Response('{"statusCode":"403"}', { status: 400 }),
    );
    const storage = supabaseStorage(config, fetchImpl);
    assert.equal(await storage.get("a.json"), '{"version":1}');
    assert.equal(calls[0]?.url, "https://abcd.supabase.co/storage/v1/object/authenticated/editions/a.json");
    assert.equal(await storage.get("a.json"), null);
    assert.equal(await storage.get("a.json"), null);
    await assert.rejects(storage.get("a.json"), /failed with 403/);
  });

  it("deletes objects with the key, 500 to a request, and fails on an error", async () => {
    const { fetchImpl, calls } = stub(
      new Response("[]", { status: 200 }),
      new Response("[]", { status: 200 }),
      new Response('{"statusCode":"403"}', { status: 400 }),
    );
    const storage = supabaseStorage(config, fetchImpl);
    const paths = Array.from({ length: 501 }, (_, index) => `papers/p/hours/${index}.json`);
    await storage.remove(paths);
    assert.equal(calls.length, 2);
    assert.equal(calls[0]?.url, "https://abcd.supabase.co/storage/v1/object/editions");
    assert.equal(calls[0]?.init.method, "DELETE");
    assert.deepEqual(JSON.parse(calls[0]?.init.body as string), { prefixes: paths.slice(0, 500) });
    assert.deepEqual(JSON.parse(calls[1]?.init.body as string), { prefixes: paths.slice(500) });
    assert.equal((calls[0]?.init.headers as Record<string, string>).authorization, "Bearer service-key");
    await assert.rejects(storage.remove(["a.json"]), /Deleting 1 objects from editions failed with 403/);
  });

  it("lists a folder with the key, page after page until one is empty, and fails on an error", async () => {
    const { fetchImpl, calls } = stub(
      new Response('[{"name":"a.json","id":"1"},{"name":"hours","id":null}]', { status: 200 }),
      new Response('[{"name":"b.json","id":"2"}]', { status: 200 }),
      new Response("[]", { status: 200 }),
      new Response('{"statusCode":"403"}', { status: 400 }),
    );
    const storage = supabaseStorage(config, fetchImpl);
    assert.deepEqual(await storage.list("papers/full-texts"), ["a.json", "b.json"]);
    assert.equal(calls[0]?.url, "https://abcd.supabase.co/storage/v1/object/list/editions");
    assert.equal(calls[0]?.init.method, "POST");
    assert.equal((calls[0]?.init.headers as Record<string, string>).authorization, "Bearer service-key");
    const asked = calls.map((call) => JSON.parse(call.init.body as string) as Record<string, unknown>);
    assert.deepEqual(asked[0], {
      prefix: "papers/full-texts",
      limit: 1000,
      offset: 0,
      sortBy: { column: "name", order: "asc" },
    });
    assert.deepEqual(
      asked.map((body) => body.offset),
      [0, 2, 3],
    );
    await assert.rejects(storage.list("papers/full-texts"), /Listing papers\/full-texts in editions failed with 403/);
  });

  it("sends nothing to delete no objects", async () => {
    const { fetchImpl, calls } = stub();
    await supabaseStorage(config, fetchImpl).remove([]);
    assert.equal(calls.length, 0);
  });
});
