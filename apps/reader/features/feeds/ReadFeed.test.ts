import { describe, expect, it, jest } from "@jest/globals";

import { NotAFeedError, readFeed } from "./ReadFeed";

const { readFileSync } = jest.requireActual<{ readFileSync(file: string, encoding: "utf8"): string }>("node:fs");

/** The same sample feeds that the hourly run's own reader is tested on. */
function fixture(name: string): string {
  return readFileSync(`../../services/ingest/fixtures/${name}`, "utf8");
}

function rss(items: string, channel = ""): string {
  return `<?xml version="1.0"?><rss version="2.0"><channel><title>T</title>${channel}${items}</channel></rss>`;
}

describe("readFeed", () => {
  it.each(["rss.xml", "atom.xml", "feed.json"])("reads %s as the hourly run does", (name) => {
    const { title, items } = readFeed(fixture(name));
    expect(title).toBe("The Example Courier");
    expect(items).toHaveLength(1);
    const [item] = items;
    expect(item).toMatchObject({
      guid: "courier-2026-0412",
      link: "https://courier.example/news/harbour-reopens?utm_source=rss&utm_medium=feed#comments",
      authors: ["Ida Pell"],
      images: [{ url: "https://courier.example/images/harbour.jpg" }],
    });
    expect(item?.summaryHtml).toMatch(/^<p>Fishing boats returned to the {2}inner harbour/);
    expect(item?.contentHtml).toMatch(/^<p>Fishing boats.*two days early\.<\/p>$/);
    expect(new Date(item?.published ?? "").toISOString()).toBe("2026-12-13T07:00:00.000Z");
  });

  it("reads the older RSS 1.0, whose stories stand beside the channel", () => {
    const { title, language, items } = readFeed(
      `<rdf:RDF><channel rdf:about="x"><title>Ajans</title><dc:language>tr</dc:language></channel>
       <item><title>Bir</title><link>https://a.example/1</link><dc:date>2026-12-13T07:00:00Z</dc:date></item></rdf:RDF>`,
    );
    expect({ title, language }).toEqual({ title: "Ajans", language: "tr" });
    expect(items[0]).toMatchObject({ title: "Bir", link: "https://a.example/1", published: "2026-12-13T07:00:00Z" });
  });

  it("reads the feed's language", () => {
    expect(readFeed(rss("", "<language>nl-NL</language>")).language).toBe("nl-NL");
    expect(readFeed(`<feed xml:lang="ar"><title>x</title></feed>`).language).toBe("ar");
    expect(readFeed(rss("")).language).toBeNull();
  });

  it("reads an Atom story written as XHTML", () => {
    const [item] = readFeed(
      `<feed><entry><title type="xhtml"><div>Boats <em>return</em></div></title><link href="https://a.example/1"/>
       <updated>2026-12-13T07:00:00Z</updated></entry></feed>`,
    ).items;
    expect(item).toMatchObject({
      title: "<div>Boats <em>return</em></div>",
      link: "https://a.example/1",
      published: "2026-12-13T07:00:00Z",
    });
  });

  it("takes the pictures of a story, also from a group, and no sound or film", () => {
    const [item] = readFeed(
      rss(`<item><title>A</title>
        <enclosure url="https://a.example/talk.mp3" type="audio/mpeg"/>
        <enclosure url="https://a.example/photo.jpg" type="image/jpeg"/>
        <media:thumbnail url="https://a.example/small.jpg" width="320"/>
        <media:group><media:content url="https://a.example/large.jpg?a=1&amp;b=2" medium="image" width="1200"/>
        <media:content url="https://a.example/film.mp4" type="video/mp4"/></media:group></item>`),
    ).items;
    expect(item?.images).toEqual([
      { url: "https://a.example/large.jpg?a=1&b=2", width: 1200 },
      { url: "https://a.example/small.jpg", width: 320 },
      { url: "https://a.example/photo.jpg" },
    ]);
  });

  it("reads a name from an RSS author, and the page from a guid when there is no link", () => {
    const [item] = readFeed(
      rss(`<item><title>A</title><guid>https://a.example/1</guid><author>desk@a.example (Ed Pike)</author></item>`),
    ).items;
    expect(item).toMatchObject({ link: "https://a.example/1", authors: ["Ed Pike"] });
  });

  it("reads what is in a CDATA section as it stands", () => {
    const [item] = readFeed(rss(`<item><title><![CDATA[Q&amp;A: <b>why</b>?]]></title></item>`)).items;
    expect(item?.title).toBe("Q&amp;A: <b>why</b>?");
  });

  it("expands no entities that a feed declares itself", () => {
    const bomb = `<?xml version="1.0"?><!DOCTYPE rss [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;">
      <!ENTITY file SYSTEM "file:///etc/passwd">]>${rss("<item><title>&b; &file;</title></item>").slice(21)}`;
    expect(readFeed(bomb).items[0]?.title).toBe("&b; &file;");
  });

  it.each([
    ["an empty answer", ""],
    ["a page", "<!DOCTYPE html><html><head></head><body><p>Hello</p></body></html>"],
    ["a feed that stops halfway", "<rss><channel><item><title>A</title>"],
    ["tags that cross", "<rss><channel><item></channel></item></rss>"],
    ["RSS without a channel", "<rss></rss>"],
    ["JSON that is no feed", `{"items": []}`],
    ["broken JSON", `{"version": "https://jsonfeed.org/version/1.1"`],
    ["elements without end", "<rss>".repeat(5_000)],
  ])("refuses %s", (_what, body) => {
    expect(() => readFeed(body)).toThrow(NotAFeedError);
  });

  it("reads a JSON Feed whose fields are not what they should be", () => {
    const body = JSON.stringify({ version: "https://jsonfeed.org/version/1.1", title: 5, items: [null, { url: 1 }] });
    expect(readFeed(body)).toMatchObject({ title: null, items: [{ authors: [], images: [] }, { link: undefined }] });
  });

  it.each([
    ["tags that never end", "<rss><channel>" + "<a ".repeat(700_000)],
    ["quotes that never end", "<rss><channel>" + `<a b="`.repeat(350_000)],
    ["comments that never end", "<rss><channel>" + "<!--".repeat(500_000)],
    ["scripts that never end", "<rss><channel>" + "<script>".repeat(250_000)],
    ["a tag full of spaces", `<rss><channel><a ${" ".repeat(2_000_000)}`],
    ["declarations that never end", "<!DOCTYPE [".repeat(180_000)],
  ])("gives up on %s at once", (_what, body) => {
    const start = performance.now();
    expect(() => readFeed(body)).toThrow(NotAFeedError);
    expect(performance.now() - start).toBeLessThan(1_000);
  });
});
