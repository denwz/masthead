/* global __dirname */

const { mkdtempSync, readdirSync, readFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { createContext, runInContext } = require("node:vm");

const { describe, expect, it, jest } = require("@jest/globals");

const buildButton = require("./build");
const manifest = require("./manifest.json");

const tab = { id: 7, url: "https://courier.example/tides", title: "Tides | Courier" };
const read = (file) => readFileSync(join(__dirname, file), "utf8");
const untilSettled = () => new Promise(setImmediate);

/** A click on the button with this tab open; `words` is what the page says of itself, or an error. */
async function click(openTab, words) {
  const line = {};
  const set = jest.fn(async () => undefined);
  const executeScript = jest.fn(async () => {
    if (words instanceof Error) {
      throw words;
    }
    return [{ result: words }];
  });
  const chrome = { tabs: { query: async () => [openTab] }, scripting: { executeScript }, storage: { local: { set } } };
  const console = { warn: () => undefined, error: () => undefined };
  runInContext(read("park.js"), createContext({ chrome, console, document: { getElementById: () => line } }));
  await untilSettled();
  return { said: line.textContent, parked: set.mock.calls.flatMap(([items]) => Object.values(items)) };
}

describe("a click on the button", () => {
  it("parks the open page with its own title and summary", async () => {
    const words = { url: tab.url, title: "Tides", summary: "Why they turn." };
    const { said, parked } = await click(tab, words);
    expect(said).toBe("Parked for your next paper.");
    expect(parked).toEqual([{ ...words, at: expect.any(Number) }]);
  });

  it("parks a page that says nothing of itself with its tab's title", async () => {
    const { parked } = await click(tab, { url: tab.url, title: "", summary: "" });
    expect(parked).toEqual([{ url: tab.url, title: tab.title, summary: null, at: expect.any(Number) }]);
  });

  it("parks a page that can't be read, such as a PDF, with its tab's title", async () => {
    const { parked } = await click(tab, new Error("Cannot access contents of the page"));
    expect(parked).toEqual([{ url: tab.url, title: tab.title, summary: null, at: expect.any(Number) }]);
  });

  it("says so when there is no web page to park", async () => {
    const { said, parked } = await click({ id: 7, url: "chrome://settings/", title: "Settings" }, {});
    expect(said).toMatch(/^This page couldn’t be parked\./);
    expect(parked).toEqual([]);
  });
});

it("hands parked pages to the app and keeps none itself", async () => {
  const kept = { "page-1": { url: tab.url, title: "Tides", summary: null, at: 1 } };
  const remove = jest.fn(async () => undefined);
  const setItem = jest.fn();
  const chrome = {
    runtime: { getManifest: () => manifest },
    storage: { local: { get: async () => kept, remove }, onChanged: { addListener: () => undefined } },
  };
  const page = { document: { documentElement: { dataset: {} } }, window: { addEventListener: () => undefined } };
  runInContext(read("bridge.js"), createContext({ chrome, console, localStorage: { setItem }, ...page }));
  await untilSettled();
  expect(setItem.mock.calls).toEqual([["slowpaper.shared.page-1", JSON.stringify(kept["page-1"])]]);
  expect(remove).toHaveBeenCalledWith(["page-1"]);
});

it("is put together with every file it names, and without its tests", () => {
  const folder = mkdtempSync(join(tmpdir(), "button-"));
  buildButton(folder);
  expect(readdirSync(folder).sort()).toEqual([
    "SharedPage.js",
    "bridge.js",
    "manifest.json",
    "park.html",
    "park.js",
    "worker.js",
  ]);
});
