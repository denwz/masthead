import { describe, expect, it, jest } from "@jest/globals";
import { park } from "@slowpaper/core";

import type { FetchedDocument } from "../feeds/FetchDocument";
import { endedAtDoor, readTitles, type TitleDependencies, wordsIn } from "./PageTitle";
import { storeInMemory } from "./ParkedFixture";

jest.mock("./ParkedFile", () => ({ parkedFile: {} }));
jest.mock("../edit/Catalogue", () => ({ sitesThatDeclined: async () => [] }));

const at = Date.UTC(2026, 11, 13, 20);
const link = "https://click.letter.example/abc";

function page(body: string, url = "https://www.courier.example/tides"): FetchedDocument {
  return { kind: "fetched", url, body };
}

type Ask = TitleDependencies["ask"];

async function reading(ask: Ask, overrides: Partial<TitleDependencies> = {}) {
  const store = storeInMemory();
  await store.change((parked) => park(parked, { url: link, title: null, at }));
  const dependencies: TitleDependencies = {
    ask,
    hasNetwork: async () => true,
    declinedSites: async () => ["stopped.example"],
    log: jest.fn(),
    ...overrides,
  };
  return { store, dependencies, read: () => readTitles(store, dependencies) };
}

describe("the title of a page", () => {
  it.each([
    ["the tab's, on one line of plain text", "<head><title>Tides &amp; time</title></head>", "Tides & time"],
    ["the one for sharing first", '<title>Tides | Courier</title><meta property="og:title" content="Tides">', "Tides"],
    ["not one from a drawing in the page", "<body><svg><title>Menu</title></svg>", null],
    ["none when it is empty", "<title> </title>", null],
    ["none when its letters could not be read", "<title>G\uFFFDndem</title>", null],
    ["none in something that is no page", "%PDF-1.7 <<", null],
    ["nothing that a script writes", "<script>'<title>No</title>'</script><title>Yes</title>", "Yes"],
  ])("is %s", async (_what, html, title) => {
    expect((await wordsIn(html)).title).toBe(title);
  });
});

describe("the summary of a page", () => {
  it.each([
    [
      "the one for sharing first",
      '<title>T</title><meta name="description" content="For searches"><meta property="og:description" content="High &amp; low">',
      "High & low",
    ],
    ["the one for searches otherwise", '<meta name="Description" content="For searches">', "For searches"],
    ["none when it is empty", '<meta name="description" content=" ">', null],
    ["none from the page's own text", '<body><p>First words</p><meta name="description" content="No">', null],
  ])("is %s", async (_what, html, summary) => {
    expect((await wordsIn(html)).summary).toBe(summary);
  });
});

describe("a door in front of the page", () => {
  const letter = "https://click.letter.example/abc";
  const story = "https://www.courier.example/tides";
  const consent = (back: string): string => `https://privacy.owner.example/consent?back=${encodeURIComponent(back)}`;

  it.each([
    ["a question about cookies on another site", consent(`${story}/accept?to=%2Ftides`), [story]],
    ["one behind a newsletter's address", consent(story), [letter, story]],
    ["one that forgot the way back in its last step", "https://ask.owner.example/?id=1", [story, consent(story)]],
    ["a way back that is written in code twice", consent(encodeURIComponent(story)), [story]],
  ])("is %s", (_what, end, through) => {
    expect(endedAtDoor(end, through)).toBe(true);
  });

  it.each([
    ["a page that was found at once", story, []],
    ["a newsletter's address that led to its story", story, [`${letter}?url=${encodeURIComponent(story)}`]],
    ["a sign-in that led back to the page", `${story}?from=sign-in`, [story, consent(story)]],
    ["an address with a broken code in it", `${story}?by=100%`, [letter]],
  ])("is not %s", (_what, end, through) => {
    expect(endedAtDoor(end, through)).toBe(false);
  });
});

describe("reading the titles that are missing", () => {
  it("keeps the reader's address and site when a door answered", async () => {
    const door = `https://privacy.owner.example/consent?back=${encodeURIComponent(link)}`;
    const { store, read } = await reading(async () => ({
      kind: "fetched",
      url: door,
      through: [link],
      body: "<title>Privacy Gate</title>",
    }));
    await read();
    expect(store.current().links).toMatchObject([{ title: null, site: "click.letter.example", needsTitle: false }]);
  });

  it("opens each page once, and names the site it led to", async () => {
    const ask = jest.fn<Ask>(async () =>
      page('<title>Tides</title><meta name="description" content="Why they turn.">'),
    );
    const { store, read } = await reading(ask);
    await read();
    await read();
    expect(ask.mock.calls).toEqual([[link, ["stopped.example"]]]);
    expect(store.current().links).toMatchObject([
      { url: link, title: "Tides", summary: "Why they turn.", site: "courier.example" },
    ]);
  });

  it("opens nothing for a page that came with its title", async () => {
    const ask = jest.fn<Ask>();
    const { store, read } = await reading(ask);
    await store.change((parked) => park(parked, { url: link, title: "Tides", at }));
    await read();
    expect(ask).not.toHaveBeenCalled();
  });

  it.each<FetchedDocument["kind"]>(["gone", "refused", "declined", "unusable", "unreachable"])(
    "keeps the address of a page that is %s, and doesn't ask again",
    async (kind) => {
      const ask = jest.fn<Ask>(async () => ({ kind, reason: "" }) as FetchedDocument);
      const { store, read } = await reading(ask);
      await read();
      await read();
      expect(ask).toHaveBeenCalledTimes(1);
      expect(store.current().links).toMatchObject([{ url: link, title: null, needsTitle: false }]);
    },
  );

  it("waits for a network, and opens nothing before that", async () => {
    const ask = jest.fn<Ask>(async () => page("<title>Tides</title>"));
    let isOnline = false;
    const { store, read } = await reading(ask, { hasNetwork: async () => isOnline });
    await read();
    expect(ask).not.toHaveBeenCalled();
    isOnline = true;
    await read();
    expect(store.current().links[0]?.title).toBe("Tides");
  });

  it("remembers that a page was opened before it asks, in case the app stops there", async () => {
    let before: boolean | undefined;
    const { store, read } = await reading(async () => {
      before = store.current().links[0]?.needsTitle;
      return page("");
    });
    await read();
    expect(before).toBe(false);
    expect(store.current().links).toMatchObject([{ title: null, site: "courier.example" }]);
  });

  it("reads one that is parked meanwhile, and never two at a time", async () => {
    const other = "https://other.example/";
    let isAsking = false;
    const { store, read } = await reading(async (url) => {
      expect(isAsking).toBe(false);
      isAsking = true;
      if (url === link) {
        await store.change((parked) => park(parked, { url: other, title: null, at }));
      }
      isAsking = false;
      return page(`<title>${url}</title>`, url);
    });
    await Promise.all([read(), read()]);
    expect(store.current().links.map(({ title }) => title)).toEqual([link, other]);
  });

  it("says in the log when it failed, and still never opens the page again", async () => {
    const ask = jest.fn<Ask>().mockRejectedValue(new Error("Broken"));
    const { dependencies, read } = await reading(ask);
    await read();
    await read();
    expect(dependencies.log).toHaveBeenCalledTimes(1);
    expect(ask).toHaveBeenCalledTimes(1);
  });
});
