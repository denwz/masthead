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
  it.each(["rss.xml", "atom.xml", "feed.json"])("reads %s as the hourly run does", async (name) => {
    const { title, items } = await readFeed(fixture(name));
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

  it("reads the older RSS 1.0, whose stories stand beside the channel", async () => {
    const { title, language, items } = await readFeed(
      `<rdf:RDF><channel rdf:about="x"><title>Ajans</title><dc:language>tr</dc:language></channel>
       <item><title>Bir</title><link>https://a.example/1</link><dc:date>2026-12-13T07:00:00Z</dc:date></item></rdf:RDF>`,
    );
    expect({ title, language }).toEqual({ title: "Ajans", language: "tr" });
    expect(items[0]).toMatchObject({ title: "Bir", link: "https://a.example/1", published: "2026-12-13T07:00:00Z" });
  });

  it("reads the feed's language", async () => {
    expect((await readFeed(rss("", "<language>nl-NL</language>"))).language).toBe("nl-NL");
    expect((await readFeed(`<feed xml:lang="ar"><title>x</title></feed>`)).language).toBe("ar");
    expect((await readFeed(rss(""))).language).toBeNull();
  });

  it("reads an Atom story written as XHTML", async () => {
    const [item] = (
      await readFeed(
        `<feed><entry><title type="xhtml"><div>Boats <em>return</em></div></title><link href="https://a.example/1"/>
       <updated>2026-12-13T07:00:00Z</updated></entry></feed>`,
      )
    ).items;
    expect(item).toMatchObject({
      title: "<div>Boats <em>return</em></div>",
      link: "https://a.example/1",
      published: "2026-12-13T07:00:00Z",
    });
  });

  it("reads the older Atom 0.3, also with its dates in Dublin Core and its HTML in an escaped CDATA section", async () => {
    const { language, items } = await readFeed(
      `<feed version="0.3" xmlns="http://purl.org/atom/ns#"><title>Kurier</title><dc:language>de</dc:language>
       <entry><title>Eins</title><link rel="alternate" href="https://a.example/1"/><dc:date>2026-12-13T07:00:00Z</dc:date>
       <content mode="escaped">&lt;![CDATA[&lt;p&gt;&lt;img src="https://a.example/1.jpg"/&gt;Boote&lt;/p&gt;]]&gt;</content>
       </entry><entry><title>Zwei</title><issued>2026-12-12T07:00:00Z</issued></entry>
       <entry><title>Drei</title><modified>2026-12-11T07:00:00Z</modified></entry></feed>`,
    );
    expect(language).toBe("de");
    expect(items[0]?.contentHtml).toBe(`<p><img src="https://a.example/1.jpg"/>Boote</p>`);
    expect(items.map(({ published }) => published)).toEqual([
      "2026-12-13T07:00:00Z",
      "2026-12-12T07:00:00Z",
      "2026-12-11T07:00:00Z",
    ]);
  });

  it("leaves an escaped CDATA section with text after it as it stands", async () => {
    const title = "&lt;![CDATA[Boats]]&gt; | The Courier";
    const { items } = await readFeed(`<feed><entry><title>${title}</title></entry></feed>`);
    expect(items[0]?.title).toBe("<![CDATA[Boats]]> | The Courier");
  });

  it("prefers Atom's own date and language, and the date a story appeared", async () => {
    const { language, items } = await readFeed(
      `<feed xml:lang="nl"><dc:language>en</dc:language><entry><dc:date>2026-12-15T07:00:00Z</dc:date>
       <modified>2026-12-14T07:00:00Z</modified><issued>2026-12-13T07:00:00Z</issued>
       <updated>2026-12-12T07:00:00Z</updated><published>2026-12-11T07:00:00Z</published></entry></feed>`,
    );
    expect({ language, published: items[0]?.published }).toEqual({ language: "nl", published: "2026-12-11T07:00:00Z" });
  });

  it("takes the pictures of a story, also from a group, and no sound or film", async () => {
    const [item] = (
      await readFeed(
        rss(`<item><title>A</title>
        <enclosure url="https://a.example/talk.mp3" type="audio/mpeg"/>
        <enclosure url="https://a.example/photo.jpg" type="image/jpeg"/>
        <media:thumbnail url="https://a.example/small.jpg" width="320"/>
        <media:group><media:content url="https://a.example/large.jpg?a=1&amp;b=2" medium="image" width="1200"/>
        <media:content url="https://a.example/film.mp4" type="video/mp4"/></media:group></item>`),
      )
    ).items;
    expect(item?.images).toEqual([
      { url: "https://a.example/large.jpg?a=1&b=2", width: 1200 },
      { url: "https://a.example/small.jpg", width: 320 },
      { url: "https://a.example/photo.jpg" },
    ]);
  });

  it("reads a name from an RSS author, and the page from a guid when there is no link", async () => {
    const [item] = (
      await readFeed(
        rss(`<item><title>A</title><guid>https://a.example/1</guid><author>desk@a.example (Ed Pike)</author></item>`),
      )
    ).items;
    expect(item).toMatchObject({ link: "https://a.example/1", authors: ["Ed Pike"] });
  });

  it("reads what is in a CDATA section as it stands", async () => {
    const [item] = (await readFeed(rss(`<item><title><![CDATA[Q&amp;A: <b>why</b>?]]></title></item>`))).items;
    expect(item?.title).toBe("Q&amp;A: <b>why</b>?");
  });

  it("expands no entities that a feed declares itself", async () => {
    const bomb = `<?xml version="1.0"?><!DOCTYPE rss [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;">
      <!ENTITY file SYSTEM "file:///etc/passwd">]>${rss("<item><title>&b; &file;</title></item>").slice(21)}`;
    expect((await readFeed(bomb)).items[0]?.title).toBe("&b; &file;");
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
    [
      "elements deeper than any feed goes",
      `<rss><channel>${"<item>".repeat(200)}${"</item>".repeat(200)}</channel></rss>`,
    ],
  ])("refuses %s", async (_what, body) => {
    await expect(readFeed(body)).rejects.toThrow(NotAFeedError);
  });

  it("reads a JSON Feed whose fields are not what they should be", async () => {
    const body = JSON.stringify({ version: "https://jsonfeed.org/version/1.1", title: 5, items: [null, { url: 1 }] });
    expect(await readFeed(body)).toMatchObject({
      title: null,
      items: [{ authors: [], images: [] }, { link: undefined }],
    });
  });

  it("lets other work come between while it reads a large feed", async () => {
    let between = 0;
    const timer = setInterval(() => (between += 1), 0);
    await readFeed(rss("<item><title>Harbour reopens</title><link>https://a.example/1</link></item>".repeat(15_000)));
    clearInterval(timer);
    expect(between).toBeGreaterThan(1);
  });

  it("reads a story with far more elements than any has, no further than one has reason to go", async () => {
    const [item] = (
      await readFeed(
        rss(`<item><title>A</title>${"<author>Ida</author>".repeat(50_000)}<link>https://a.example/1</link></item>`),
      )
    ).items;
    expect(item).toMatchObject({ title: "A", link: undefined });
    expect(item?.authors.length).toBeLessThan(2_000);
  });

  it.each([
    ["tags that never end", "<rss><channel>" + "<a ".repeat(700_000)],
    ["quotes that never end", "<rss><channel>" + `<a b="`.repeat(350_000)],
    ["comments that never end", "<rss><channel>" + "<!--".repeat(500_000)],
    ["scripts that never end", "<rss><channel>" + "<script>".repeat(250_000)],
    ["a tag full of spaces", `<rss><channel><a ${" ".repeat(2_000_000)}`],
    ["entities in a feed that never ends", `<rss><channel><item><title>${"&amp;".repeat(390_000)}`],
    ["a tag full of quotes", `<rss><channel><a ${'"'.repeat(2_000_000)}`],
    ["declarations that never end", "<!DOCTYPE [".repeat(180_000)],
  ])("gives up on %s at once", async (_what, body) => {
    const start = performance.now();
    await expect(readFeed(body)).rejects.toThrow(NotAFeedError);
    expect(performance.now() - start).toBeLessThan(1_000);
  });
});
