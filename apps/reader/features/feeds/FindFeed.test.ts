import { describe, expect, it, jest } from "@jest/globals";

import { askFeed, type AskSite, findFeed } from "./FindFeed";

const now = Date.UTC(2026, 11, 14, 6);
const rss = `<rss><channel><title>The &amp; Courier</title><language>nl_NL</language>
  <item><title>Harbour reopens</title><link>/1</link></item></channel></rss>`;

/** A web of made-up pages; every other address answers 404. */
function web(pages: Record<string, string>): jest.Mock<AskSite> {
  return jest.fn<AskSite>(async (url) => {
    const body = pages[url];
    return body === undefined ? { kind: "gone", reason: "answered 404" } : { kind: "fetched", url, body };
  });
}

function page(head: string, body = ""): string {
  return `<!DOCTYPE html><html><head><script>if (a<b && c=="</p>") {}</script>${head}</head><body>${body}</body></html>`;
}

function announcing(href: string, title = "", type = "application/rss+xml"): string {
  return `<link rel="alternate" type="${type}" title="${title}" href="${href}">`;
}

describe("findFeed", () => {
  it("reads the feed at the address itself", async () => {
    const ask = web({ "https://courier.example/rss.xml": rss });
    expect(await findFeed("courier.example/rss.xml", ask, now)).toMatchObject({
      kind: "feed",
      feed: {
        url: "https://courier.example/rss.xml",
        title: "The & Courier",
        language: "nl-NL",
        stories: [{ title: "Harbour reopens", canonicalUrl: "https://courier.example/1" }],
      },
    });
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("reads the feed a page announces, without the one of its comments", async () => {
    const head = announcing("http://courier.example/news.xml") + announcing("/comments/feed/", "Comments");
    const ask = web({ "https://courier.example/": page(head), "https://courier.example/news.xml": rss });
    expect(await findFeed("courier.example", ask, now)).toMatchObject({
      kind: "feed",
      feed: { url: "https://courier.example/news.xml" },
    });
  });

  it("lets the reader pick when a page announces several", async () => {
    const head = [
      announcing("/world.xml", "World"),
      announcing("/world.xml", "World again"),
      announcing("/sport.xml", "", "application/atom+xml"),
      announcing("https://192.168.1.1/feed", "Router"),
      announcing("/day.md", "Markdown", "text/markdown"),
    ].join("");
    expect(await findFeed("courier.example", web({ "https://courier.example/": page(head) }), now)).toEqual({
      kind: "several",
      choices: [
        { url: "https://courier.example/world.xml", title: "World" },
        { url: "https://courier.example/sport.xml", title: null },
      ],
    });
  });

  it("finds the feeds on a page that a site announces as if it were one", async () => {
    const list = page(
      "",
      `<a href="/rss">This page</a><a href="/rss/a.xml">A</a><a href="/rss/b.xml">B</a><a href="/">Home</a>`,
    );
    const ask = web({ "https://courier.example/": page(announcing("/rss")), "https://courier.example/rss": list });
    expect(await findFeed("courier.example", ask, now)).toEqual({
      kind: "several",
      choices: [
        { url: "https://courier.example/rss/a.xml", title: null },
        { url: "https://courier.example/rss/b.xml", title: null },
      ],
    });
  });

  it("looks where sites often keep a feed, also when the page itself is refused", async () => {
    const ask = web({ "https://courier.example/rss.xml": rss });
    expect(await findFeed("https://courier.example/news/today", ask, now)).toMatchObject({
      kind: "feed",
      feed: { url: "https://courier.example/rss.xml" },
    });
  });

  it("follows the only link to a feed on the page, at the site itself", async () => {
    const body = `<a href=/rss/courier class='btn'>RSS</a> <a href="https://elsewhere.example/feed">Friends</a>`;
    const ask = web({ "https://courier.example/": page("", body), "https://courier.example/rss/courier": rss });
    expect(await findFeed("courier.example", ask, now)).toMatchObject({
      kind: "feed",
      feed: { url: "https://courier.example/rss/courier" },
    });
  });

  it("offers twenty feeds at most, each under a name that fits, however many a page has", async () => {
    const announced = Array.from({ length: 500 }, (_, index) =>
      announcing(`/${index}.xml`, `<b>${"é".repeat(300)}</b>`),
    );
    const fromHead = await findFeed(
      "courier.example",
      web({ "https://courier.example/": page(announced.join("")) }),
      now,
    );
    const linked = Array.from({ length: 30_000 }, (_, index) => `<a href="/rss/${index}">x</a>`).join("");
    const fromBody = await findFeed("courier.example", web({ "https://courier.example/": page("", linked) }), now);
    for (const found of [fromHead, fromBody]) {
      expect(found.kind === "several" && found.choices.length).toBe(20);
    }
    expect(fromHead.kind === "several" && fromHead.choices[0]?.title).toBe("é".repeat(100));
  });

  it("looks no further than a page has reason to go", async () => {
    const elsewhere = Array.from({ length: 1_000 }, (_, index) => `<a href="/news/${index}">x</a>`).join("");
    const site = (links: string) => web({ "https://courier.example/": page("", `${links}<a href="/rss/all">x</a>`) });
    const only = { "https://courier.example/rss/all": rss };
    const asking = (links: string): AskSite => {
      const [first, second] = [site(links), web(only)];
      return async (url) => (url in only ? second(url) : first(url));
    };
    expect(await findFeed("courier.example", asking(`<a href="/a">x</a>`.repeat(2_000)), now)).toMatchObject({
      kind: "feed",
    });
    expect(await findFeed("courier.example", asking(elsewhere), now)).toEqual({ kind: "none" });
  });

  it("says when a site has no feed", async () => {
    const ask = web({ "https://courier.example/": page("", `<a href="/about">About</a>`) });
    expect(await findFeed("courier.example", ask, now)).toEqual({ kind: "none" });
  });

  it("passes on what a site that refuses or is gone answered", async () => {
    expect(await findFeed("courier.example", web({}), now)).toEqual({ kind: "gone", reason: "answered 404" });
  });

  it("asks once, and no more, a site that doesn't answer", async () => {
    const ask = jest.fn<AskSite>(async () => ({ kind: "unreachable", reason: "did not answer" }));
    expect(await findFeed("courier.example", ask, now)).toEqual({ kind: "unreachable", reason: "did not answer" });
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("asks nobody when what was typed is no site", async () => {
    const ask = web({});
    expect(await findFeed("my router", ask, now)).toMatchObject({ kind: "refused" });
    expect(ask).not.toHaveBeenCalled();
  });
});

describe("askFeed", () => {
  it("keeps the address it asked, and reads links from where that leads", async () => {
    const ask: AskSite = async () => ({ kind: "fetched", url: "https://cdn.example/today", body: rss });
    const answer = await askFeed("https://courier.example/feed", ask, now);
    expect(answer).toMatchObject({
      feed: { url: "https://courier.example/feed", stories: [{ canonicalUrl: "https://cdn.example/1" }] },
    });
  });

  it("says when the answer is no feed any more", async () => {
    const ask = web({ "https://courier.example/feed": page("") });
    expect(await askFeed("https://courier.example/feed", ask, now)).toMatchObject({ kind: "unusable" });
  });
});
