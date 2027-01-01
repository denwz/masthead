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

  it("takes no more of a page's words than the iPhone's share button, and no address the app refuses", async () => {
    const swift = readFileSync(join(__dirname, "../share-button/SharedPage.swift"), "utf8");
    const limit = (name) => Number(new RegExp(`${name} = (\\d+)`).exec(swift)[1]);
    const long = "x".repeat(6_000_000);
    const { parked } = await click(tab, { url: tab.url, title: long, summary: long });
    expect([parked[0].title.length, parked[0].summary.length]).toEqual([limit("mostLetters"), limit("mostLetters")]);
    const { said } = await click(tab, {
      url: tab.url.padEnd(limit("longestAddress") + 1, "x"),
      title: "",
      summary: "",
    });
    expect(said).toMatch(/^This page couldn’t be parked\./);
  });

  it("says so when there is no web page to park", async () => {
    const { said, parked } = await click({ id: 7, url: "chrome://settings/", title: "Settings" }, {});
    expect(said).toMatch(/^This page couldn’t be parked\./);
    expect(parked).toEqual([]);
  });
});

it("hands each parked page to the app, also when the browser has no room for one", async () => {
  const page1 = { url: tab.url, title: "Tides", summary: null, at: 1 };
  const kept = { "page-0": { ...page1, title: "No room", at: 0 }, "page-1": page1 };
  const remove = jest.fn(async () => undefined);
  const setItem = jest.fn((_key, text) => {
    if (text.includes("No room")) {
      throw new Error("QuotaExceededError");
    }
  });
  const chrome = {
    runtime: { getManifest: () => manifest },
    storage: { local: { get: async () => kept, remove }, onChanged: { addListener: () => undefined } },
  };
  const page = { document: { documentElement: { dataset: {} } }, window: { addEventListener: () => undefined } };
  runInContext(
    read("bridge.js"),
    createContext({ chrome, console: { error: () => undefined }, localStorage: { setItem }, ...page }),
  );
  await untilSettled();
  expect(setItem).toHaveBeenLastCalledWith("slowpaper.shared.page-1", JSON.stringify(page1));
  expect(remove.mock.calls).toEqual([["page-1"]]);
});

it("is put together with every file it names, and without its tests", () => {
  const folder = mkdtempSync(join(tmpdir(), "button-"));
  buildButton(folder);
  expect(readdirSync(folder).sort()).toEqual([
    "SharedPage.js",
    "bridge.js",
    "icon-128.png",
    "icon-16.png",
    "icon-32.png",
    "icon-48.png",
    "manifest.json",
    "park.html",
    "park.js",
    "tones.css",
    "worker.js",
  ]);
});
