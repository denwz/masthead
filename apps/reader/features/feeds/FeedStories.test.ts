import { describe, expect, it } from "@jest/globals";
import type { FeedStory } from "@slowpaper/core";

import { mostFeedStories, storiesOf } from "./FeedStories";
import type { FeedItem } from "./ReadFeed";

const feedUrl = "https://courier.example/feed.xml";
const now = Date.UTC(2026, 11, 14, 6);

function item(given: Partial<FeedItem> = {}): FeedItem {
  return { title: "Harbour reopens", link: "https://courier.example/1", authors: [], images: [], ...given };
}

function stories(...items: FeedItem[]): Promise<FeedStory[]> {
  return storiesOf({ title: null, language: null, items }, feedUrl, now);
}

async function story(given: Partial<FeedItem>): Promise<FeedStory | undefined> {
  return (await stories(item(given)))[0];
}

const words = (count: number): string => Array.from({ length: count }, (_, index) => `word${index}`).join(" ");

describe("storiesOf", () => {
  it("gives what the feed gave as plain text, and its address without what counts clicks", async () => {
    expect(
      await story({
        title: "Harbour reopens &amp; <em>boats</em> return",
        link: "/1?utm_source=rss#top",
        summaryHtml: "<p>Boats&nbsp;are  back.</p><script>track()</script>",
        authors: ["Ida Pell", "desk@courier.example", "Ida Pell", "Ed Pike"],
        images: [{ url: "/a.jpg", width: 1200 }],
        published: "Sun, 13 Dec 2026 07:00:00 GMT",
      }),
    ).toEqual({
      canonicalUrl: "https://courier.example/1",
      title: "Harbour reopens & boats return",
      standfirst: "Boats are back.",
      excerptTruncated: false,
      byline: "Ida Pell, Ed Pike",
      imageUrl: "https://courier.example/a.jpg",
      imageWidth: 1200,
      publishedAt: Date.UTC(2026, 11, 13, 7),
    });
  });

  it("gives a headline alone, as TLDR's feeds do", async () => {
    expect(await story({})).toMatchObject({ standfirst: null, byline: null, imageUrl: null, publishedAt: null });
  });

  it("takes the first paragraph when the feed holds the whole story, and only that", async () => {
    const whole = `<h2>First&nbsp;lines</h2><div>${words(130)}</div>`;
    expect((await story({ summaryHtml: whole }))?.standfirst).toBe("First lines");
    expect((await story({ contentHtml: `<p>Lead.</p>${whole}` }))?.standfirst).toBe("Lead.");
    expect((await story({ summaryHtml: "Short.", contentHtml: whole }))?.standfirst).toBe("Short.");
    expect((await story({ summaryHtml: `<p>${words(130)}</p>` }))?.standfirst).toBeNull();
  });

  it("knows a whole story in a script without spaces", async () => {
    const whole = `<p>港が再開した。</p><p>${"漁船が内港に戻った。".repeat(120)}</p>`;
    expect((await story({ summaryHtml: whole }))?.standfirst).toBe("港が再開した。");
  });

  it("says when the feed cut its summary short", async () => {
    expect((await story({ summaryHtml: "The boats are […]" }))?.excerptTruncated).toBe(true);
  });

  it("finds a picture in the story's own text, but no tracking pixel, and none that isn't public https", async () => {
    const html = (src: string, size = ""): string => `<p>x</p><img src="${src}" ${size}>`;
    expect(await story({ contentHtml: html("a.jpg", `width="640"`), link: "/news/1" })).toMatchObject({
      imageUrl: "https://courier.example/news/a.jpg",
      imageWidth: 640,
    });
    expect((await story({ contentHtml: html("a.gif", `width="1" height="1"`) }))?.imageUrl).toBeNull();
    expect((await story({ contentHtml: html("http://courier.example/a.jpg") }))?.imageUrl).toBeNull();
    expect((await story({ images: [{ url: "https://192.168.1.1/camera.jpg" }] }))?.imageUrl).toBeNull();
  });

  it("tries ten pictures and no more, because each address takes time to read", async () => {
    const unusable = Array.from({ length: 9 }, (_, index) => ({ url: `http://courier.example/${index}.jpg` }));
    const usable = { url: "https://courier.example/a.jpg" };
    expect((await story({ images: [...unusable, usable] }))?.imageUrl).toBe(usable.url);
    expect((await story({ images: [...unusable, unusable[0] ?? usable, usable] }))?.imageUrl).toBeNull();
  });

  it("gives no date where the feed's can't be right", async () => {
    for (const published of ["yesterday", "", "2027-06-01T00:00:00Z"]) {
      expect((await story({ published }))?.publishedAt).toBeNull();
    }
  });

  it.each(["javascript:alert(1)", "data:text/html,x", "http://192.168.1.1/reboot", "https://router.local/", undefined])(
    "leaves out a story that leads to %s",
    async (link) => {
      expect(await stories(item({ link }))).toEqual([]);
    },
  );

  it("leaves out a story without a headline, or with one that would fill the screen", async () => {
    expect(await stories(item({ title: "<b> </b>" }), item({ title: undefined }), item({ title: words(200) }))).toEqual(
      [],
    );
  });

  it("gives each address once, and only the newest stories, newest first", async () => {
    const many = Array.from({ length: mostFeedStories + 50 }, (_, day) =>
      item({ title: `Day ${day}`, link: `/${day}`, published: new Date(now - (200 - day) * 86_400_000).toISOString() }),
    );
    const given = await stories(
      ...many,
      item({ title: "Again", link: `/149?utm_source=x`, published: many[0]?.published }),
    );
    expect(given).toHaveLength(mostFeedStories);
    expect(given[0]?.title).toBe("Day 149");
    expect(given.at(-1)?.title).toBe("Day 50");
  });

  it("keeps the feed's order for stories without a date", async () => {
    expect(
      (await stories(item({ title: "A", link: "/a" }), item({ title: "B", link: "/b" }))).map(({ title }) => title),
    ).toEqual(["A", "B"]);
  });

  it("reads scripts of every direction", async () => {
    expect((await story({ title: "زلزال في المغرب" }))?.title).toBe("زلزال في المغرب");
    expect((await story({ title: "&#2342;&#2367;&#2354;&#2381;&#2354;&#2368;" }))?.title).toBe("दिल्ली");
  });

  const large = 1_500_000;
  it.each<[string, Partial<FeedItem>]>([
    ["paragraphs", { summaryHtml: "<p>".repeat(large / 3) }],
    ["pictures", { contentHtml: "<img src=a>".repeat(large / 11) }],
    ["one long name in a tag", { contentHtml: `<img ${"a".repeat(large)}>` }],
    ["spaces in a tag", { contentHtml: `<img a${" ".repeat(large)}>` }],
    ["quotes that never close", { contentHtml: `<img a=" `.repeat(large / 9) }],
    ["empty lines", { summaryHtml: "\n ".repeat(large / 2) }],
    ["signs that start no tag", { title: "<".repeat(large) }],
    ["an author like an address", { authors: ["a@a".repeat(large / 3)] }],
    ["pictures that can't be shown", { images: Array(100_000).fill({ url: "http://a.example/a.jpg" }) }],
    ["authors", { authors: Array.from({ length: 50_000 }, (_, index) => `Name ${index}`) }],
  ])("isn't held up by a story full of %s", async (_what, given) => {
    const start = performance.now();
    expect((await stories(item(given))).length).toBeLessThanOrEqual(1);
    expect(performance.now() - start).toBeLessThan(2_000);
  });
});
