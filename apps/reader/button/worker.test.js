/* global __dirname */

const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { createContext, runInContext } = require("node:vm");

const { describe, expect, it, jest } = require("@jest/globals");

const manifest = require("./manifest.json");

const origin = "chrome-extension://button";
const url = "https://courier.example/feed";

/** The button's worker with a browser around it that answers every request with `response`. */
function startWorker(response) {
  const heard = {};
  const updateSessionRules = jest.fn(async () => undefined);
  const chrome = {
    runtime: { id: "button", getManifest: () => manifest, onMessage: { addListener: (hear) => (heard.ask = hear) } },
    webRequest: { onBeforeRedirect: { addListener: (hear) => (heard.redirect = hear) } },
    declarativeNetRequest: { updateSessionRules },
  };
  const fetch = jest.fn(async () => response);
  const location = { origin };
  const context = createContext({ AbortSignal, Blob, Uint8Array, btoa, chrome, fetch, location });
  runInContext(readFileSync(join(__dirname, "worker.js"), "utf8"), context);
  const ask = (asked) => new Promise((resolve) => heard.ask({ maxBytes: 10, ...asked }, {}, resolve));
  return { ask, fetch, updateSessionRules, redirect: (details) => heard.redirect(details) };
}

describe("the button", () => {
  it("runs only in our own page", () => {
    expect(manifest.content_scripts.map(({ matches }) => matches)).toEqual([["http://localhost:8092/*"]]);
    expect(manifest.externally_connectable).toBeUndefined();
  });

  it("asks without cookies and doesn't follow a redirect", async () => {
    const { ask, fetch } = startWorker(new Response("<rss/>", { headers: { "content-type": "text/xml" } }));
    expect(await ask({ url })).toEqual({ status: 200, headers: { "content-type": "text/xml" }, body: btoa("<rss/>") });
    expect(fetch.mock.calls[0][1]).toMatchObject({ credentials: "omit", redirect: "manual" });
  });

  it("gives our app's name for its own requests only", () => {
    const { updateSessionRules } = startWorker(new Response(""));
    const [{ addRules }] = updateSessionRules.mock.calls[0];
    expect(addRules.map(({ condition }) => condition.initiatorDomains)).toEqual([["button"]]);
  });

  it("says where a redirect of its own request leads, not of someone else's", async () => {
    const { ask, fetch, redirect } = startWorker({ type: "opaqueredirect" });
    const answer = ask({ url });
    while (fetch.mock.calls.length === 0) {
      await new Promise(setImmediate);
    }
    redirect({ url, redirectUrl: "https://tracker.example/", initiator: "https://news.example" });
    redirect({ url, redirectUrl: "https://feeds.courier.example/", initiator: origin });
    expect(await answer).toMatchObject({ status: 302, headers: { location: "https://feeds.courier.example/" } });
  });

  it("stops reading once a document is larger than the app takes", async () => {
    const letGo = jest.fn();
    const pull = (controller) => controller.enqueue(new Uint8Array(6));
    const { ask } = startWorker(new Response(new ReadableStream({ pull, cancel: letGo })));
    expect(atob((await ask({ url })).body)).toHaveLength(12);
    expect(letGo).toHaveBeenCalled();
  });

  it("never asks by http", async () => {
    const { ask, fetch } = startWorker(new Response(""));
    expect(await ask({ url: "http://router.example/" })).toHaveProperty("failed");
    expect(fetch).not.toHaveBeenCalled();
  });
});
