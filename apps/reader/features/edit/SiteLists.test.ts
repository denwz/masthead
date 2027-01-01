import { describe, expect, it, jest } from "@jest/globals";
import { type PublishedSiteLists, siteListsVersion, type SuggestedSite } from "@slowpaper/core";

import type { FetchedJson } from "../edition/EditionSource";
import { renewSiteLists, siteListsSource } from "../edition/SiteListsFile";
import { loadSiteLists, type SiteListsDependencies } from "./SiteLists";

jest.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: { configure: () => undefined, fetch: async () => ({ isConnected: true }) },
}));
jest.mock("../own/OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));

const site = (name: string): SuggestedSite => ({
  url: `https://${name}.example/rss`,
  name,
  publisher: name,
  language: "tr",
  about: "National",
  small: false,
  ticked: true,
  termsRead: "2027-01-01",
});
const lists = (name: string, ...sites: string[]): PublishedSiteLists => ({
  version: siteListsVersion,
  name,
  countries: { TR: sites.map(site) },
});

function dependencies(kept: unknown, fetched: FetchedJson, rest: Partial<SiteListsDependencies> = {}) {
  let text = kept === null ? null : JSON.stringify(kept);
  const fetchLists = jest.fn(async () => fetched);
  const note = jest.fn();
  return {
    saved: () => (text === null ? null : (JSON.parse(text) as PublishedSiteLists).name),
    fetchLists,
    note,
    deps: {
      fetchLists,
      store: {
        read: async () => text,
        write: async (json: string) => {
          text = json;
        },
      },
      hasOwnPaper: () => true,
      declined: async () => [],
      note,
      ...rest,
    },
  };
}

const names = async (deps: SiteListsDependencies): Promise<string[] | string> => {
  const state = await loadSiteLists(deps);
  return state.kind === "ready" ? (state.countries.TR ?? []).map(({ name }) => name) : state.kind;
};

describe("the lists for the country pages", () => {
  it("come from the phone when the reader's papers keep them up to date, and are fetched and kept otherwise", async () => {
    const withPaper = dependencies(lists("old", "one"), { kind: "fetched", json: lists("new", "two") });
    expect(await names(withPaper.deps)).toEqual(["one"]);
    expect(withPaper.fetchLists).not.toHaveBeenCalled();

    const without = dependencies(
      lists("old", "one"),
      { kind: "fetched", json: lists("new", "two") },
      { hasOwnPaper: () => false },
    );
    expect(await names(without.deps)).toEqual(["two"]);
    expect(without.saved()).toBe("new");
  });

  it("fall back on the kept ones, and say what went wrong when there are none", async () => {
    const offline: FetchedJson = { kind: "offline", cause: "no network" };
    const noPaper = { hasOwnPaper: () => false };
    expect(await names(dependencies(lists("old", "one"), offline, noPaper).deps)).toEqual(["one"]);
    expect(await names(dependencies(null, offline).deps)).toBe("offline");
    expect(await names(dependencies(null, { kind: "failed", reason: "500" }).deps)).toBe("failed");
    expect(await names(dependencies(null, { kind: "fetched", json: { version: 2 } }).deps)).toBe("failed");
  });

  it("are fetched again when what the phone kept can't be read", async () => {
    const broken = dependencies({ version: 9 }, { kind: "fetched", json: lists("new", "two") });
    expect(await names(broken.deps)).toEqual(["two"]);
  });

  it("leave out a site that has asked us to stop since", async () => {
    const { deps } = dependencies(
      lists("old", "one", "two"),
      { kind: "failed", reason: "" },
      {
        declined: async () => ["one.example"],
      },
    );
    expect(await names(deps)).toEqual(["two"]);
  });

  it("show even when the phone can't keep them", async () => {
    const full = dependencies(null, { kind: "fetched", json: lists("new", "two") });
    full.deps.store.write = async () => Promise.reject(new Error("disk full"));
    expect(await names(full.deps)).toEqual(["two"]);
    expect(full.note).toHaveBeenCalledWith("The lists of suggested sites could not be kept", expect.any(Error));
  });
});

describe("renewing them beside a paper", () => {
  it("fetches only when the pool names other lists than the phone has", async () => {
    const { deps, fetchLists, saved } = dependencies(lists("old", "one"), {
      kind: "fetched",
      json: lists("new", "two"),
    });
    await renewSiteLists("old", deps);
    await renewSiteLists(null, deps);
    expect(fetchLists).not.toHaveBeenCalled();
    await renewSiteLists("new", deps);
    expect([fetchLists.mock.calls.length, saved()]).toEqual([1, "new"]);
  });
});

describe("where they come from", () => {
  it("is one file for every country, the fixture in development, and nowhere in a build without an address", async () => {
    const fetchSpy = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("stop"));
    await siteListsSource("https://papers.example")();
    expect(fetchSpy.mock.calls.map(([asked]) => asked)).toEqual(["https://papers.example/papers/site-lists.json"]);
    fetchSpy.mockRestore();
    expect((await siteListsSource(null, true)()).kind).toBe("fetched");
    expect((await siteListsSource(null, false)()).kind).toBe("failed");
  });
});
