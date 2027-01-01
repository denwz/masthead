import { describe, expect, it, jest } from "@jest/globals";
import {
  editPaper,
  type EditionBundle,
  feedSourceId,
  itemsOf,
  mostReaderFeeds,
  type Paper,
  type StoryPool,
} from "@slowpaper/core";

import { fixturePool } from "../edition/EditionFixture";
import { type Fetcher, fetchForDelivery, fetchLatest } from "../edition/EditionSource";
import { type EditionDependencies, openEdition, printPaperNow, refreshSaved } from "../edition/OpenEdition";
import { type AskSiteForPaper, backgroundPatience, openingPatience } from "../feeds/AskFeeds";
import { documentLimits, fetchDocument } from "../feeds/FetchDocument";
import { ownEditionNow, type OwnEditionDependencies, ownEditionSource, poolCutoff } from "./OwnEdition";

jest.mock("./OwnPaperFile", () => ({
  ownPaperFile: { readSync: () => null, write: async () => undefined, keepAside: () => undefined },
}));

const dayMs = 24 * 60 * 60 * 1000;
/** 06:30 in London on 14 December 2026, served by the pool of 05Z. */
const delivery = Date.UTC(2026, 11, 14, 6, 30);
const clock = { deliveryTime: "06:30", timezone: "Europe/London" };
const pool = fixturePool();
const withoutFeeds: Paper = {
  id: "yours",
  name: "Mine",
  sections: [
    { id: "news", name: "News", budget: 6 },
    { id: "nederland", name: "Nederland", budget: 5 },
  ],
  sources: [{ sourceId: "harbour-courier", trust: "normal", sectionId: "news" }],
  rules: [],
  ...clock,
};
const nos = { url: "https://feeds.nos.example/nieuws", name: "NOS", language: "nl" };
const letter = { url: "https://letter.example/rss/ai", name: "Letter", language: null };
const withNos = editPaper(withoutFeeds, { kind: "addFeed", sectionId: "nederland", feed: nos });
const withBoth = editPaper(withNos, { kind: "addFeed", sectionId: "news", feed: letter });

type Item = { slug: string; title?: string; at?: number };

function rss(...items: Item[]): string {
  const entries = items.map(({ slug, title = `Headline ${slug}`, at }) => {
    const date = at === undefined ? "" : `<pubDate>${new Date(at).toUTCString()}</pubDate>`;
    return `<item><title>${title}</title><link>https://nos.example/${slug}</link>${date}</item>`;
  });
  return `<rss><channel><title>NOS</title>${entries.join("")}</channel></rss>`;
}

/** What a site does when the phone asks it: answer, or anything else. */
type Site = (init: RequestInit) => Promise<Response>;
const answers =
  (body: string, status = 200): Site =>
  async () =>
    new Response(body, { status });
const silent: Site = () => new Promise(() => undefined);
/** For a paper that has to give up on a silent site. The others wait long enough for a slow test machine. */
const impatient = { patience: { afterPoolMs: 50, inAllMs: 200 } };

/** A phone with its files and the internet around it, on which the reader opens their paper on the morning of a day. */
function phone(sites: Record<string, Site>) {
  const files = new Map<string, string>();
  const asked: string[] = [];
  const notes: string[] = [];
  const file = (name: string) => ({
    read: async () => files.get(name) ?? null,
    write: async (text: string) => void files.set(name, text),
  });
  const storesOf = (paperId: string) => ({ store: file(paperId), earlierStore: file(`${paperId}-earlier`) });
  let today = pool;
  const internet: Fetcher = async (url, init) => {
    asked.push(url);
    if (url.startsWith("https://ours.example/")) {
      return new Response(JSON.stringify(today));
    }
    const site = sites[url];
    if (site === undefined) {
      throw new TypeError(`Nobody expected ${url} to be asked`);
    }
    return site(init);
  };
  const ask: AskSiteForPaper = (url, { timeoutMs, declinedSites, signal }) =>
    fetchDocument(url, {
      limits: { ...documentLimits, timeoutMs },
      userAgent: "Slowpaper/1.0",
      declinedSites,
      signal,
      fetchImpl: internet,
    });
  const ownPaper = (
    paper: Paper,
    now: number,
    patience = { afterPoolMs: 5_000, inAllMs: 5_000 },
  ): OwnEditionDependencies => ({
    fetchPool: (forDelivery) =>
      fetchForDelivery("https://ours.example", "pool", forDelivery, poolCutoff, internet, async () => true),
    own: {
      current: () => ({ from: "morning-brief", paper }),
      edit: async () => {
        throw new Error("not in this test");
      },
      start: async () => undefined,
      keptAside: () => null,
      subscribe: () => () => undefined,
    },
    storesOf,
    feeds: { ask, patience, memory: file("feeds"), now: () => now },
    renewSiteLists: jest.fn(),
    readerClock: () => clock,
    clock: () => performance.now(),
    note: (message) => notes.push(message),
  });
  const phoneAt = (paper: Paper, now: number, own: OwnEditionDependencies): EditionDependencies => ({
    ...storesOf(paper.id),
    fetchEdition: ownEditionSource(own),
    fetchNow: ownEditionNow(own, () => fetchLatest("https://ours.example", "pool", internet, async () => true)),
    now,
    clock,
    log: (message) => notes.push(message),
    note: (message) => notes.push(message),
    textsStore: file("texts"),
    fetchTexts: async () => ({ kind: "failed", reason: "no texts in this test" }),
    prefetch: async () => true,
  });
  return {
    files,
    asked,
    notes,
    sites,
    /** The reader asks for a paper at this moment, while our newest pool was cut off at `cutoff`. */
    printNow: async (paper: Paper, shown: EditionBundle, now: number, cutoff: number) => {
      today = { ...pool, cutoff };
      const deps = phoneAt(paper, now, ownPaper(paper, now));
      const printed = await printPaperNow(deps, shown, false);
      const { state } = await openEdition(deps);
      if (state.kind !== "ready") {
        throw new Error(`The paper is ${state.kind}`);
      }
      return { printed, bundle: state.bundle };
    },
    open: async (
      paper: Paper,
      day = 0,
      {
        patience = undefined as OwnEditionDependencies["feeds"]["patience"] | undefined,
        published = {} as Partial<StoryPool>,
        movedTo = clock.deliveryTime,
      } = {},
    ): Promise<EditionBundle> => {
      today = { ...pool, cutoff: pool.cutoff + day * dayMs, ...published };
      const dependencies: EditionDependencies = {
        ...phoneAt(paper, delivery + day * dayMs, ownPaper(paper, delivery + day * dayMs, patience)),
        now: delivery + day * dayMs + (movedTo === clock.deliveryTime ? 0 : dayMs / 2),
        clock: { ...clock, deliveryTime: movedTo },
      };
      const { state, refreshAfter } = await openEdition(dependencies);
      if (refreshAfter !== null) {
        await refreshSaved(dependencies, refreshAfter);
      }
      if (state.kind !== "ready") {
        throw new Error(`${state.kind}: ${notes.join("; ")}`);
      }
      return state.bundle;
    },
  };
}

function own(bundle: EditionBundle): string[] {
  return itemsOf(bundle.edition)
    .filter((item) => item.article.sourceId.startsWith("feed:"))
    .map((item) => item.article.canonicalUrl.replace("https://nos.example/", ""));
}

function missing(bundle: EditionBundle): Record<string, string | null> {
  const added = (bundle.paper.rules?.sources ?? []).flatMap(({ name, feed }) =>
    feed === undefined ? [] : [[name, feed.missing]],
  );
  return Object.fromEntries(added) as Record<string, string | null>;
}

describe("printing the feeds the reader added", () => {
  it("prints their stories in their Section, with the feed's own headline, under the name the reader saw", async () => {
    const { open } = phone({ [nos.url]: answers(rss({ slug: "haven", title: "Haven weer open", at: delivery })) });
    const bundle = await open(withNos);
    const item = itemsOf(bundle.edition).find((entry) => entry.article.title === "Haven weer open");
    expect(item?.reasons).toContainEqual(expect.objectContaining({ kind: "section", sectionId: "nederland" }));
    expect(bundle.sources[feedSourceId(nos.url)]).toBe("NOS");
    expect(missing(bundle)).toEqual({ NOS: null });
  });

  it("fills a Section that has nothing else, up to its number", async () => {
    const items = Array.from({ length: 8 }, (_, index) => ({ slug: `s${index}`, at: delivery - index * 60_000 }));
    const { open } = phone({ [nos.url]: answers(rss(...items)) });
    expect(own(await open(withNos))).toEqual(["s0", "s1", "s2", "s3", "s4"]);
  });

  it("asks our server the same with and without feeds, and tells it nothing about them", async () => {
    const plain = phone({});
    await plain.open(withoutFeeds);
    const { open, asked } = phone({ [nos.url]: answers(rss()), [letter.url]: silent });
    await open(withBoth, 0, impatient);
    const ours = asked.filter((url) => url.startsWith("https://ours.example/"));
    expect(ours).toEqual(plain.asked);
    expect(ours).toHaveLength(1);
    expect(asked).toHaveLength(3);
  });

  it("asks the publishers once a day, however often the reader opens the paper", async () => {
    const { open, asked } = phone({ [nos.url]: answers(rss({ slug: "a", at: delivery })) });
    const first = await open(withNos);
    const again = await open(withNos);
    expect(own(again)).toEqual(own(first));
    expect(asked.filter((url) => url === nos.url)).toHaveLength(1);
  });

  it("asks nothing more that day when the reader moves their time to the evening", async () => {
    const { open, asked } = phone({ [nos.url]: answers(rss({ slug: "a", at: delivery })) });
    await open(withNos);
    expect(own(await open(withNos, 0, { movedTo: "18:00", published: { cutoff: delivery + dayMs / 3 } }))).toEqual([
      "a",
    ]);
    expect(asked.filter((url) => url === nos.url)).toHaveLength(1);
  });

  it("asks them once more, and only when there is a new paper, after our server was late", async () => {
    const { open, asked, sites } = phone({ [nos.url]: answers(rss({ slug: "a", at: delivery })) });
    await open(withNos);
    sites[nos.url] = answers(rss({ slug: "b", at: delivery + dayMs }, { slug: "a", at: delivery }));
    const late = { published: { cutoff: pool.cutoff } };
    for (let opening = 0; opening < 4; opening += 1) {
      expect(own(await open(withNos, 1, late))).toEqual(["a"]);
    }
    const askedOnce = asked.filter((url) => url === nos.url).length;
    expect(askedOnce).toBe(2);
    expect(own(await open(withNos, 1))).toEqual(["b"]);
    expect(own(await open(withNos, 1))).toEqual(["b"]);
    expect(asked.filter((url) => url === nos.url)).toHaveLength(3);
  });

  it("lets go of the feeds when our server has no paper", async () => {
    let request: AbortSignal | null | undefined;
    const { open, sites } = phone({ [nos.url]: answers(rss()) });
    await open(withNos);
    sites[nos.url] = (init) => {
      request = init.signal;
      return new Promise(() => undefined);
    };
    await open(withNos, 1, { published: { version: 0 as 1 } });
    expect(request?.aborted).toBe(true);
  });

  it("asks nothing of a source that is left out", async () => {
    const { open, asked } = phone({});
    const muted = editPaper(withNos, { kind: "leaveOutSource", sourceId: feedSourceId(nos.url) });
    expect(missing(await open(muted))).toEqual({ NOS: null });
    expect(asked).toHaveLength(1);
  });
});

describe("new means new to this phone", () => {
  it("prints a story once, however long its feed lists it, and one dated before the last paper that came after it", async () => {
    const letterOf = (day: number): Item => ({
      slug: `issue-${day}`,
      at: Date.UTC(2026, 11, 14 + day) - 12 * 3_600_000,
    });
    const sites: Record<string, Site> = {};
    const { open } = phone(sites);
    const mornings: string[][] = [];
    for (let day = 0; day < 6; day += 1) {
      const listed = Array.from({ length: day + 1 }, (_, back) => letterOf(day - back));
      sites[nos.url] = answers(rss(...listed));
      mornings.push(own(await open(withNos, day)));
    }
    expect(mornings).toEqual([["issue-0"], ["issue-1"], ["issue-2"], ["issue-3"], ["issue-4"], ["issue-5"]]);
  });

  it("prints each issue of a feed that gives them all the same headline", async () => {
    const sites: Record<string, Site> = {};
    const { open } = phone(sites);
    const mornings: string[][] = [];
    for (let day = 0; day < 4; day += 1) {
      const issues = Array.from({ length: day + 1 }, (_, back) => ({
        slug: `s${day - back}`,
        title: "The news today",
      }));
      sites[nos.url] = answers(rss(...issues));
      mornings.push(own(await open(withNos, day)));
    }
    expect(mornings).toEqual([["s0"], ["s1"], ["s2"], ["s3"]]);
  });

  it("does the same for a feed without dates", async () => {
    const sites: Record<string, Site> = {};
    const { open } = phone(sites);
    const mornings: string[][] = [];
    for (let day = 0; day < 6; day += 1) {
      sites[nos.url] = answers(rss(...Array.from({ length: day + 1 }, (_, back) => ({ slug: `s${day - back}` }))));
      mornings.push(own(await open(withNos, day)));
    }
    expect(mornings).toEqual([["s0"], ["s1"], ["s2"], ["s3"], ["s4"], ["s5"]]);
  });

  it("brings the stories of a morning its feed didn't answer the morning after", async () => {
    const sites: Record<string, Site> = { [nos.url]: answers(rss({ slug: "a", at: delivery })) };
    const { open } = phone(sites);
    await open(withNos);
    sites[nos.url] = silent;
    expect(own(await open(withNos, 1, impatient))).toEqual([]);
    sites[nos.url] = answers(rss({ slug: "b", at: delivery + dayMs }, { slug: "a", at: delivery }));
    expect(own(await open(withNos, 2))).toEqual(["b"]);
  });

  it("prints all the same when what it remembered can't be read, without what the last paper printed", async () => {
    const { open, files, notes } = phone({
      [nos.url]: answers(rss({ slug: "a", at: delivery }, { slug: "old", at: delivery - 4 * dayMs })),
    });
    expect(own(await open(withNos))).toEqual(["a"]);
    for (const broken of [
      "{",
      "[]",
      `{"seen":{"x":3},"declinedSites":[]}`,
      `{"seen":{},"declinedSites":[3]}`,
      `{"seen":{},"declinedSites":[]}`,
    ]) {
      files.set("feeds", broken);
      files.set("yours-earlier", "[]");
      const printed = files.get("yours") as string;
      expect(own(await open(withNos, 1))).toEqual([]);
      files.set("yours", printed);
    }
    expect(notes.filter((note) => note.startsWith("What your own sources listed before"))).toHaveLength(5);
  });
});

describe("a feed that is slow, broken or hostile", () => {
  it("doesn't hold up the paper, which names it", async () => {
    const { open, notes } = phone({ [nos.url]: silent, [letter.url]: answers(rss({ slug: "a", at: delivery })) });
    const startedAt = performance.now();
    const bundle = await open(withBoth, 0, { patience: { afterPoolMs: 1_000, inAllMs: 5_000 } });
    expect(performance.now() - startedAt).toBeLessThan(3_000);
    expect(own(bundle)).toEqual(["a"]);
    expect(missing(bundle)).toEqual({ NOS: "noAnswer", Letter: null });
    expect(notes).toContainEqual(expect.stringContaining("NOS is not in today's paper"));
  });

  it("lets go of a feed that comes too late, and doesn't add it that day", async () => {
    let request: AbortSignal | null | undefined;
    const { open } = phone({
      [nos.url]: async (init) => {
        request = init.signal;
        await new Promise((resolve) => setTimeout(resolve, 150));
        return new Response(rss({ slug: "late", at: delivery }));
      },
    });
    const patience = { afterPoolMs: 20, inAllMs: 5_000 };
    expect(own(await open(withNos, 0, { patience }))).toEqual([]);
    expect(request?.aborted).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(own(await open(withNos, 0, { patience }))).toEqual([]);
  });

  it.each<[string, Site, string]>([
    ["is empty", answers(""), "noAnswer"],
    ["has no stories", answers(rss()), "empty"],
    ["is malformed", answers("<rss><channel><item><title>Half"), "noAnswer"],
    ["is a page", answers("<!doctype html><html><body>Hello</body></html>"), "noAnswer"],
    ["is too large", answers(`<rss><channel>${" ".repeat(documentLimits.maxBytes)}`), "noAnswer"],
    [
      "redirects without end",
      async () => new Response(null, { status: 302, headers: { location: nos.url } }),
      "noAnswer",
    ],
    [
      "leads into the reader's home",
      async () => new Response(null, { status: 302, headers: { location: "http://192.168.1.1/" } }),
      "noAnswer",
    ],
    ["fails", answers("", 500), "noAnswer"],
    ["is gone", answers("", 410), "gone"],
    ["has stopped", answers(rss({ slug: "last", at: delivery - 100 * dayMs })), "quiet"],
    ["goes deeper than any feed", answers("<rss>".repeat(100_000)), "noAnswer"],
  ])("prints the paper, and says so, when a feed %s", async (_what, site, why) => {
    const bundle = await phone({ [nos.url]: site }).open(withNos);
    expect(bundle.edition.storyCount).toBeGreaterThan(0);
    expect(own(bundle)).toEqual([]);
    expect(missing(bundle)).toEqual({ NOS: why });
  });

  it("prints words, never scripts or links that run something", async () => {
    const body = `<!DOCTYPE rss [<!ENTITY a "boom"><!ENTITY b "&a;&a;&a;">]><rss><channel>
      <item><title>Safe &lt;script&gt;alert(1)&lt;/script&gt;&b;</title><link>https://nos.example/safe</link></item>
      <item><title>Runs</title><link>javascript:alert(1)</link></item></channel></rss>`;
    const bundle = await phone({ [nos.url]: answers(body) }).open(withNos);
    expect(own(bundle)).toEqual(["safe"]);
    expect(JSON.stringify(bundle)).not.toMatch(/script|boom/);
  });

  it("asks a paper full of feeds all at once", async () => {
    const feeds = Array.from({ length: mostReaderFeeds }, (_, index) => ({ ...nos, url: `${nos.url}/${index}` }));
    const full = feeds.reduce<Paper>(
      (paper, feed) => editPaper(paper, { kind: "addFeed", sectionId: "nederland", feed }),
      withoutFeeds,
    );
    let waiting = 0;
    const all: Site = async () => {
      waiting += 1;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return new Response(rss({ slug: "a", at: delivery }));
    };
    const bundle = await phone(Object.fromEntries(feeds.map(({ url }) => [url, all]))).open(full);
    expect(waiting).toBe(mostReaderFeeds);
    // One address is one story, however many feeds list it.
    expect(own(bundle)).toEqual(["a"]);
  });
});

describe("a publisher who asked us to stop", () => {
  it("is left out from the day the pool says so, and not asked again after that", async () => {
    const { open, asked } = phone({ [nos.url]: answers(rss({ slug: "a", at: delivery })) });
    const published = { declinedSites: ["nos.example"] };
    const first = await open(withNos, 0, { published });
    expect(own(first)).toEqual([]);
    expect(missing(first)).toEqual({ NOS: "declined" });
    expect(missing(await open(withNos, 1, { published }))).toEqual({ NOS: "declined" });
    expect(asked.filter((url) => url === nos.url)).toHaveLength(1);
  });
});

describe("the time a paper waits for feeds", () => {
  it("is two seconds more than for the pool and five in all, or fifteen in the background", () => {
    expect(openingPatience).toEqual({ afterPoolMs: 2_000, inAllMs: 5_000 });
    expect(backgroundPatience.inAllMs).toBe(15_000);
  });
});

describe("a paper printed when the reader asks (spec 021, step 3)", () => {
  const noon = Date.UTC(2026, 11, 14, 12, 0);
  const hourMs = 60 * 60 * 1000;
  const headlines = ({ edition }: EditionBundle): string[] => itemsOf(edition).map(({ article }) => article.title);

  it("asks the added sites once more, prints what is new, and the next regular paper repeats none of it", async () => {
    const reader = phone({ [nos.url]: answers(rss({ slug: "morning" })) });
    const morning = await reader.open(withNos);
    reader.sites[nos.url] = answers(rss({ slug: "noon" }, { slug: "morning" }));
    const { printed, bundle } = await reader.printNow(withNos, morning, noon, noon - hourMs);
    expect(printed).toEqual({ outcome: "printed", bundle });
    expect(headlines(bundle)).toContain("Headline noon");
    expect(headlines(bundle).filter((headline) => headlines(morning).includes(headline))).toEqual([]);

    reader.sites[nos.url] = answers(rss({ slug: "evening" }, { slug: "noon" }, { slug: "morning" }));
    const tomorrow = await reader.open(withNos, 1);
    expect(tomorrow.date).toBe("2026-12-15");
    expect(headlines(tomorrow)).toContain("Headline evening");
    const before = [...headlines(morning), ...headlines(bundle)];
    expect(headlines(tomorrow).filter((headline) => before.includes(headline))).toEqual([]);
  });

  it("asks them once for a pool, also when nothing came of it", async () => {
    const reader = phone({ [nos.url]: answers(rss({ slug: "morning" })) });
    const onlyNos: Paper = { ...withNos, sources: withNos.sources.filter(({ feed }) => feed !== undefined) };
    const morning = await reader.open(onlyNos);
    reader.asked.length = 0;
    for (const minutes of [0, 5]) {
      const { printed } = await reader.printNow(onlyNos, morning, noon + minutes * 60_000, noon - hourMs);
      expect(printed).toEqual({ outcome: "nothingNew" });
    }
    expect(reader.asked.filter((url) => url === nos.url)).toHaveLength(1);
  });

  it("repeats nothing when the reader prints many papers in a day", async () => {
    const reader = phone({ [nos.url]: answers(rss({ slug: "morning" })) });
    const morning = await reader.open(withNos);
    let shown = morning;
    for (const hour of [1, 2, 3, 4, 5]) {
      reader.sites[nos.url] = answers(rss({ slug: `at${hour}` }));
      const { bundle } = await reader.printNow(withNos, shown, noon + hour * hourMs, noon + (hour - 1) * hourMs);
      expect(headlines(bundle)).toContain(`Headline at${hour}`);
      expect(headlines(bundle).filter((headline) => headlines(morning).includes(headline))).toEqual([]);
      shown = bundle;
    }
    const tomorrow = await reader.open(withNos, 1);
    expect(headlines(tomorrow).filter((headline) => headlines(morning).includes(headline))).toEqual([]);
  });

  it("asks no added site while our pool is the one the paper was printed from", async () => {
    const reader = phone({ [nos.url]: answers(rss({ slug: "morning" })) });
    const morning = await reader.open(withNos);
    reader.asked.length = 0;
    const { printed, bundle } = await reader.printNow(withNos, morning, delivery + hourMs / 2, pool.cutoff);
    expect(printed).toEqual({ outcome: "nothingNew" });
    expect(bundle.edition).toEqual(morning.edition);
    expect(reader.asked.filter((url) => url === nos.url)).toEqual([]);
  });
});
