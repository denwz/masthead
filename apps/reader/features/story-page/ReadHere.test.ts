import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { Article } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { Platform } from "react-native";

import easConfig from "../../eas.json";
import { countVisit, mayReadPage, printedPage, readStoryPage } from "./ReadHere";

jest.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: { configure: jest.fn(), fetch: jest.fn(async () => ({ isConnected: true })) },
}));

const lead = { ...fixture.edition.frontPage[0]?.article, standfirst: "The wall held." } as Article;
const words = "The harbour wall held through the night, although the water stood higher than in any year since.";
const page = `<html><body><article>${`<p>${words}</p>`.repeat(6)}</article></body></html>`;
const { signal } = new AbortController();

function answers(body: string, init?: ResponseInit): jest.SpiedFunction<typeof fetch> {
  return jest.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(body, init));
}

afterEach(() => {
  jest.restoreAllMocks();
  delete process.env.EXPO_PUBLIC_READ_HERE;
});

describe("the lock on reading here (spec 024, item 7)", () => {
  it("is off unless the build sets it, and in a browser", () => {
    expect(mayReadPage(lead, [])).toBe(false);
    process.env.EXPO_PUBLIC_READ_HERE = "0";
    expect(mayReadPage(lead, [])).toBe(false);
    process.env.EXPO_PUBLIC_READ_HERE = "1";
    expect(mayReadPage(lead, [])).toBe(true);
    jest.replaceProperty(Platform, "OS", "web");
    expect(mayReadPage(lead, [])).toBe(false);
  });

  it("is opened by one build only, which can't go to TestFlight or the App Store", () => {
    const opened = Object.entries(easConfig.build).filter(([, build]) =>
      JSON.stringify(build).includes("EXPO_PUBLIC_READ_HERE"),
    );
    expect(opened.map(([name]) => name)).toEqual(["own-devices"]);
    expect(easConfig.build["own-devices"].distribution).toBe("internal");
    expect(Object.keys(easConfig.submit)).not.toContain("own-devices");
    expect(JSON.stringify(easConfig.build)).not.toContain('"extends"');
  });
});

describe("readStoryPage", () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_READ_HERE = "1";
  });

  it("asks the site once, without a cookie, and gives the whole story", async () => {
    const fetch = answers(page);
    await expect(readStoryPage(lead, [], signal)).resolves.toMatchObject({ kind: "whole" });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      lead.canonicalUrl,
      expect.objectContaining({
        credentials: "omit",
        headers: expect.objectContaining({ "cache-control": "no-store" }),
      }),
    );
  });

  it("doesn't take the page of a sign-in elsewhere for the story", async () => {
    jest.spyOn(globalThis, "fetch").mockImplementation(async (url) =>
      String(url).startsWith("https://door.example/")
        ? new Response(page)
        : new Response("", {
            status: 302,
            headers: { location: `https://door.example/?back=${encodeURIComponent(lead.canonicalUrl)}` },
          }),
    );
    await expect(readStoryPage(lead, [], signal)).resolves.toMatchObject({ kind: "elsewhere" });
  });

  it("doesn't ask a publisher whose stories open on their own site, also not after a redirect", async () => {
    expect(mayReadPage(lead, ["example.org"])).toBe(false);
    const fetch = answers("", { status: 302, headers: { location: "https://gazette.example/a" } });
    await expect(readStoryPage(lead, ["gazette.example"], signal)).resolves.toMatchObject({ kind: "elsewhere" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("opens a story at its publisher when the licence asks for authors and the page names none", async () => {
    const story = { ...lead, canonicalUrl: "https://techpolicy.press/the-wall" };
    answers(page);
    await expect(readStoryPage(story, [], signal)).resolves.toMatchObject({ kind: "elsewhere" });
    answers(page.replace("<html>", '<html><head><meta name="author" content="Ada Vries"></head>'));
    await expect(readStoryPage(story, [], signal)).resolves.toMatchObject({ kind: "whole", author: "Ada Vries" });
  });

  it.each([
    ["refuses", () => answers("No", { status: 403 })],
    ["can't be reached", () => jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Gone"))],
  ])("opens a story at its publisher when the site %s", async (_, given) => {
    given();
    await expect(readStoryPage(lead, [], signal)).resolves.toMatchObject({ kind: "elsewhere" });
  });

  it("asks nothing without a network", async () => {
    const fetch = answers(page);
    jest.mocked(NetInfo.fetch).mockResolvedValueOnce({ isConnected: false } as NetInfoState);
    await expect(readStoryPage(lead, [], signal)).resolves.toMatchObject({ kind: "elsewhere" });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("a publisher's visit counter (spec 024, item 6)", () => {
  const story = { ...lead, canonicalUrl: "https://theconversation.com/the-wall-298620" };
  const script = '<script async src="https://counter.theconversation.com/content/298620/count"></script>';

  beforeEach(() => {
    process.env.EXPO_PUBLIC_READ_HERE = "1";
  });

  it("is found on the page of a publisher who asks for it, and on no other", async () => {
    answers(page.replace("</article>", `</article>${script}`));
    await expect(readStoryPage(story, [], signal)).resolves.toMatchObject({
      kind: "whole",
      counter: "https://counter.theconversation.com/content/298620/count.gif",
    });
    await expect(readStoryPage(lead, [], signal)).resolves.toMatchObject({ kind: "whole", counter: null });
  });

  it("is a condition: without it the story opens at its publisher", async () => {
    answers(page);
    await expect(readStoryPage(story, [], signal)).resolves.toMatchObject({ kind: "elsewhere" });
  });

  it("changes nothing for the reader when it doesn't answer", async () => {
    const info = jest.spyOn(console, "info").mockImplementation(() => undefined);
    answers("", { status: 503 });
    await expect(countVisit("https://counter.example/content/1/count.gif")).resolves.toBeUndefined();
    expect(info).toHaveBeenCalledWith("A publisher's visit counter answered 503");
  });
});

describe("printedPage", () => {
  const paragraph = (text: string) => ({ kind: "paragraph" as const, runs: [{ text }] });

  it("lets go of the standfirst only when the text begins with it, so that nothing moves", () => {
    const begins = [paragraph("The wall held. It was close."), paragraph("The end.")];
    expect(printedPage(lead, begins)).toEqual({ title: lead.title, standfirst: null, blocks: begins });
    const later = [paragraph("It was a long night."), paragraph("Nobody slept."), paragraph("The wall held.")];
    expect(printedPage(lead, later)).toEqual({ title: lead.title, standfirst: "The wall held.", blocks: later });
  });
});
