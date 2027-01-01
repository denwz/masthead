import { describe, expect, it } from "@jest/globals";

import { readPage } from "./ReadPage";

const url = "https://courier.example/news/harbour";
const sentence =
  "The harbour wall held through the night, although the water stood higher than in any year since the war.";
const paragraphs = Array.from({ length: 6 }, (_, index) => `${sentence} That was hour ${index + 1}.`);
const story = paragraphs.map((text) => `<p>${text}</p>`).join("");

function page(article: string, head = ""): string {
  return `<!DOCTYPE html><html><head><title>The wall held</title>${head}</head><body>
    <nav><ul><li><a href="/">Home</a></li></ul></nav><article>${article}</article><footer>All rights reserved</footer>
    </body></html>`;
}

async function linesOf(html: string): Promise<string[]> {
  const read = await readPage(html, url, null);
  if (read.kind === "elsewhere") {
    throw new Error(read.reason);
  }
  return read.blocks.map((block) => block.runs.map((run) => run.text).join(""));
}

describe("readPage", () => {
  it("finds the story, with its author, links and marks", async () => {
    const last = '<p>See <a href="/tides">the <em>tide</em> tables</a> &amp; stay in.</p>';
    const read = await readPage(page(story + last, '<meta name="author" content="By Ada Vries">'), url, "Short.");
    expect(read).toMatchObject({ kind: "whole", author: "Ada Vries", picturesLeftOut: false });
    expect(read.kind === "whole" && read.blocks).toHaveLength(7);
    expect(read.kind === "whole" && read.blocks.at(-1)?.runs).toEqual([
      { text: "See " },
      { text: "the ", url: "https://courier.example/tides" },
      { text: "tide", em: true, url: "https://courier.example/tides" },
      { text: " tables", url: "https://courier.example/tides" },
      { text: " & stay in." },
    ]);
  });

  it("reads a page whose tags are left open, as a browser does", async () => {
    const open = `<html><head><title>The wall held<body><div><article>${paragraphs.map((text) => `<p>${text}`).join("\n")}`;
    await expect(linesOf(open.replace("held<body>", "held</title><body>"))).resolves.toEqual(paragraphs);
  });

  it("leaves out captions, labels, hidden words, calls to read on and what stands below the story", async () => {
    const article =
      `<span>Courier News</span>${story}` +
      '<figure><img src="wall.jpg"><figcaption>The wall. Photo: A. Vries</figcaption></figure>' +
      '<div class="beyondwords-player-box">You can now listen to this story.</div>' +
      '<p>Read <a href="/map">the map<span class="sr-only"> (opens in a new window)</span></a>.</p>' +
      '<p><a href="/news"><strong>SIGN UP FOR THE HARBOUR LETTER</strong></a></p>' +
      '<p>Tags: <a href="/tag/sea">sea</a></p><h2>Read also</h2>';
    await expect(linesOf(page(article))).resolves.toEqual([...paragraphs, "Read the map."]);
  });

  describe("a main element inside the article", () => {
    const asks = `<h6>Thank you for donating.</h6><p>${"We could not make this paper without the support of our readers, every day. ".repeat(3)}</p>`;
    const share = '<ul><li><a href="/share"><i class="fa-brands fa-twitter"></i> Twitter</a></li></ul>';
    const more = Array.from(
      { length: 6 },
      (_, hour) => `The water fell again after hour ${hour}, as the harbour office had said.`,
    );
    const moreText = more.map((text) => `<p>${text}</p>`).join("");

    it("is the whole story on a site that asks for donations around it", async () => {
      const marked = page(`<div>${asks}</div><main>${story}</main>${share}<div>${asks}</div>`);
      const html = marked.replace("<article>", `<main><div>${asks}</div><article>`);
      const read = await readPage(html, "https://www.dutchnews.nl/2027/01/harbour/", null);
      expect(read.kind === "whole" && read.blocks.map(({ runs }) => runs[0]?.text)).toEqual(paragraphs);
    });

    it.each([
      ["what stands above it", `${moreText}<main>${story}</main>`, [...more, ...paragraphs]],
      [
        "what follows it",
        `<main>${story}</main><h2>The day after</h2>${moreText}`,
        [...paragraphs, "The day after", ...more],
      ],
    ])("loses nothing of %s on any other site", async (_, article, lines) => {
      await expect(linesOf(page(article))).resolves.toEqual(lines);
    });

    it("of a comment is not taken for the story on any other site", async () => {
      const comment = `<article><main>${moreText}</main></article>`;
      const read = await readPage(page(story).replace("</article>", `</article>${comment}`), url, null);
      expect(read.kind === "elsewhere" || read.blocks[0]?.runs[0]?.text === paragraphs[0]).toBe(true);
    });
  });

  it("takes an icon for no box that a script fills", async () => {
    const icon = '<p><a href="/share"><i class="fa fa-twitter"></i> Share</a></p>';
    await expect(linesOf(page(paragraphs.map((text) => `<p>${text}</p>`).join(icon)))).resolves.toEqual(
      expect.arrayContaining(paragraphs),
    );
  });

  it("says that pictures are left out only when some stand between the story's lines", async () => {
    const picture = '<figure><img src="wall.jpg"><figcaption>The wall. Photo: A. Vries</figcaption></figure>';
    const left = async (article: string) => {
      const read = await readPage(page(article), url, null);
      return read.kind === "whole" && read.picturesLeftOut;
    };
    await expect(left(`${picture}${story}<img src="editor.jpg">`)).resolves.toBe(false);
    await expect(left(`${story}${picture}<p>${sentence} It was over.</p>`)).resolves.toBe(true);
  });

  it.each([
    ["a box beside the story", `<aside class="sidebar"><p>${sentence} That was in 1953.</p></aside>`],
    ["the facts of the story", `<div class="related-facts"><p>${`${sentence} `.repeat(3)}</p></div>`],
    ["a video in a caption's frame", '<figure><iframe src="https://video.example/1"></iframe></figure>'],
    ["a small table", '<div class="sidebar"><table><tr><td>High</td><td>04:10</td></tr></table></div>'],
  ])("notices that %s would be missing", async (_, part) => {
    const end = `<p>${sentence} It was over.</p>`;
    await expect(linesOf(page(`${story}${part}${end}`))).rejects.toThrow();
    const below = page(`${story}${end}`).replace("<footer>", `<div><a href="/share">Share</a></div>${part}<footer>`);
    await expect(linesOf(below)).resolves.toContain(`${sentence} It was over.`);
  });

  it("leaves out links to other stories, the page's title and what the page's own copy lacks", async () => {
    const own = `<script type="application/ld+json">{"articleBody":"${[...paragraphs, "It was over by the morning."].join(" ")}"}</script>`;
    const between =
      '<div class="related"><p>Read also: <a href="/a">The sea took the old pier in one night, and nobody saw it</a></p></div>' +
      `<aside class="sidebar"><p>The Courier lives from its readers, so please think of us this winter.</p></aside>`;
    await expect(linesOf(page(`${story}${between}<p>It was over by the morning.</p>`, own))).resolves.toEqual([
      ...paragraphs,
      "It was over by the morning.",
    ]);
  });

  it.each([
    "Log in to continue reading this story.",
    "Subscribe for €1 a week to read the rest of this story.",
    "Please enable JavaScript to view this page.",
    "We and our 842 partners store information on your device.",
    "Log in of maak een account aan om verder te lezen.",
    "Dit artikel is alleen voor abonnees.",
    "Bitte einloggen, um den Artikel zu lesen.",
    "Create a free account to continue reading",
    "Unlock this article",
    "This article is for members",
    "You’ve reached your limit of free articles",
    "Lees verder met een abonnement",
    "Lesen Sie diesen Artikel mit einem Abo weiter",
    "Aboneliğinizle okumaya devam etmek için giriş yapın",
    "Haberin devamını okumak için giriş yapın.",
  ])("doesn't take a page that says %j for a whole story", async (door) => {
    await expect(readPage(page(`${story}<p>${door}</p>`), url, null)).resolves.toEqual({
      kind: "elsewhere",
      reason: "the page asks for something before it shows the story",
    });
  });

  it.each([
    ["a last heading", "<h2>Subscribe to continue reading</h2>"],
    ["a last heading in Dutch", "<h2>Verder lezen? Word abonnee</h2>"],
    ["a box after the article", '</article><div class="paywall"><p>Subscribe to continue reading</p></div><article>'],
    ["an aside", "<aside><p>Already a subscriber? Sign in.</p></aside>"],
    ["a button", "<button>Subscribe to continue reading</button>"],
    [
      "a box below the share links",
      `${"<div><a>Share</a></div>".repeat(8)}<aside>Subscribe to continue reading</aside>`,
    ],
    ["a form", "<form><label>Log in to read the rest</label><input></form>"],
  ])("notices a door after the story's last line in %s", async (_, door) => {
    await expect(readPage(page(`${story}${door}`), url, null)).resolves.toEqual({
      kind: "elsewhere",
      reason: "the page asks for something before it shows the rest",
    });
  });

  it("doesn't mind a door in the page's menu or far below the story", async () => {
    const menu = '<div class="menu"><a href="/in">Already a subscriber?</a></div>';
    const below = "<div>More about the sea</div>".repeat(6);
    const html = page(story).replace("<article>", `${menu}<article>`);
    await expect(linesOf(html.replace("<footer>", `${below}${menu}<footer>`))).resolves.toEqual(paragraphs);
  });

  it.each([
    ['<div hidden=""', "hidden"],
    ['<div style="display: none"', "not displayed"],
  ])("notices the rest of the story in %s", async (box) => {
    const rest = `${box}>${`<p>${sentence} And on it went.</p>`.repeat(8)}</div>`;
    await expect(readPage(page(`${story}${rest}`), url, null)).resolves.toMatchObject({ kind: "elsewhere" });
  });

  it.each([
    ["counts its pages", page(`${story}<p>Page 1 of 3</p>`)],
    ["names a next page below it", page(`${story}<aside><a href="/b">Next page</a></aside>`)],
    ["leads to the next page", page(`${story}<div><a href="/news/harbour?page=2">Next page</a></div>`)],
    ["has numbers for its pages", page(`${story}<nav><a href="/news/harbour/2">2</a></nav>`)],
    ["names the next page in its head", page(story, '<link rel="next" href="/news/harbour/2">')],
  ])("leaves a story at its publisher when it %s", async (_, html) => {
    await expect(readPage(html, url, null)).resolves.toMatchObject({ kind: "elsewhere" });
  });

  it("takes the next story for no next page", async () => {
    const others = '<link rel="next" href="/news/storm"><link rel="next" href="/news/harbour-guide-2027">';
    await expect(linesOf(page(`${story}<nav><a href="/news/2">2</a></nav>`, others))).resolves.toEqual(paragraphs);
  });

  const end = `<p>${sentence} It was over.</p>`;
  it.each([
    ["a live blog", `${story}<div id="wpcom-liveblog-container"></div>`],
    ["a chart", `${story}<div class="flourish-embed" data-src="1"></div>${end}`],
    ["a drawn chart", `${story}<svg><text>1950</text><text>2000</text><text>2050</text></svg>${end}`],
    ["a drawing by a script", `${story}<div><canvas></canvas></div>${end}`],
    ["a list of short lines", `${story}<aside>${"<div>Sand, rope, lamp</div>".repeat(4)}</aside>${end}`],
    ["a short last line", `${story}<aside>Nobody was hurt.</aside>`],
  ])("notices that %s would be missing", async (_, article) => {
    await expect(readPage(page(article), url, null)).resolves.toMatchObject({ kind: "elsewhere" });
  });

  it("prints a story with a logo, an empty box for an advertisement and questions that open", async () => {
    const parts =
      '<svg><path d="M0 0"/></svg><div id="advertisement"></div><h3><button>How high was the water?</button></h3>';
    await expect(linesOf(page(`${story}${parts}${end}`))).resolves.toEqual([
      ...paragraphs,
      "How high was the water?",
      `${sentence} It was over.`,
    ]);
  });

  it.each([
    "Wij en onze partners slaan informatie op een apparaat op, zoals cookies, en verwerken persoonsgegevens. ",
    "Wir speichern Informationen auf einem Gerät, zum Beispiel Cookies, und verarbeiten personenbezogene Daten. ",
    "Biz ve ortaklarımız cihazınızda çerez gibi bilgileri saklar ve kişisel verileri işleriz. ",
  ])("doesn't take a long question about cookies for a story: %s", async (line) => {
    const question = `<p>${line.repeat(5)}</p>`.repeat(4);
    await expect(readPage(page(question), url, null)).resolves.toMatchObject({ kind: "elsewhere" });
  });

  it("prints a story about signing in", async () => {
    const about = `${sentence} Visitors who log in to read the tide tables will find them changed. ${sentence}`;
    await expect(linesOf(page(`${story}<p>${about}</p>`))).resolves.toEqual([...paragraphs, about]);
  });

  it("takes a short text for a story only when the page's own copy says so", async () => {
    const short = `<p>${paragraphs[0]}</p><p>${paragraphs[1]}</p>`;
    await expect(readPage(page(short), url, null)).resolves.toMatchObject({ kind: "elsewhere" });
    const own = `<script type="application/ld+json">{"articleBody":"${paragraphs.slice(0, 2).join(" ")}"}</script>`;
    await expect(linesOf(page(short, own))).resolves.toEqual(paragraphs.slice(0, 2));
  });

  it.each([
    ["says so to search engines", '<script type="application/ld+json">{"isAccessibleForFree": "False"}</script>'],
    [
      "says so with an address",
      '<script type="application/ld+json">{"isAccessibleForFree":"https://schema.org/False"}</script>',
    ],
    ["says so in its head", '<meta itemprop="isAccessibleForFree" content="false">'],
    ["says so in its head the other way round", '<meta content="False" itemprop="isAccessibleForFree"/>'],
    ["says so in another way", '<script type="application/ld+json">{"isAccessibleForFree":false}</script>'],
    ["is locked", '<meta property="article:content_tier" content="locked">'],
    ["is metered", "<meta content='metered' property='article:content_tier'>"],
  ])("leaves a story at its publisher when the page %s", async (_, head) => {
    await expect(readPage(page(story, head), url, null)).resolves.toEqual({
      kind: "elsewhere",
      reason: "the page says that it isn't free",
    });
  });

  it("reads a story that its page calls free", async () => {
    const head = '<script type="application/ld+json">{"isAccessibleForFree":true}</script>';
    await expect(linesOf(page(story, `${head}<meta property="article:content_tier" content="free">`))).resolves.toEqual(
      paragraphs,
    );
  });

  it.each([
    ["a video", '<iframe src="https://video.example/1"></iframe>'],
    ["a player that a script would fill", '<div class="video-player_box"></div>'],
    ["a script's own player", "<harbour-player></harbour-player>"],
    ["a table", "<table><tr><td>High</td><td>04:10</td></tr></table>"],
  ])("leaves a story with %s at its publisher", async (_, part) => {
    const read = await readPage(page(`${story}${part}<p>${sentence}</p>`), url, null);
    expect(read.kind).toBe("elsewhere");
  });

  it("notices a part that wasn't found by the page's own copy of the story", async () => {
    const head = (copy: string) => `<script type="application/ld+json">{"articleBody":"${copy}"}</script>`;
    await expect(linesOf(page(story, head(paragraphs.join("\n"))))).resolves.toEqual(paragraphs);
    await expect(readPage(page(story, head([...paragraphs, ...paragraphs].join(" "))), url, null)).resolves.toEqual({
      kind: "elsewhere",
      reason: "the page's own copy of the story is longer",
    });
  });

  it.each([
    ["holds no more than the feed", page(story), paragraphs.join(" ")],
    ["is only a heading above a video", page(`<h2>${sentence} ${sentence}</h2>`), null],
    ["breaks off", page(`${story}<p>And then the water…</p>`), null],
    ["is empty", "", null],
    ["asks to log in", page('<form><input name="email"><button>Log in</button></form>'), null],
  ])("leaves a story at its publisher when the page %s", async (_, html, excerpt) => {
    await expect(readPage(html, url, excerpt)).resolves.toMatchObject({ kind: "elsewhere" });
  });

  it.each([
    ["elements inside each other", "<div>".repeat(400_000)],
    ["elements", "<p>a".repeat(500_000)],
    ["unfinished tags", "<meta article:content_tier ".repeat(70_000)],
    ["words in one tag", `<meta ${"article:content_tier ".repeat(95_000)}>`],
    ["notes", '<meta property="article:content_tier" content="free">'.repeat(38_000)],
    ["links with numbers", '<a href="/news/harbour-2027">2</a>'.repeat(58_000)],
    ["words that mean something", `<p>${"page 1 log in to subscribe to ".repeat(66_000)}</p>`],
    ["short lines", "<p>a b</p>".repeat(200_000)],
    ["unfinished data", '<script type="application/ld+json">'.repeat(60_000)],
    ["quotes", "<a href='".repeat(200_000)],
    ["comments", "<!--".repeat(500_000)],
  ])("gives up soon on two megabytes of %s", async (_, html) => {
    const start = performance.now();
    await expect(readPage(html, url, null)).resolves.toMatchObject({ kind: "elsewhere" });
    expect(performance.now() - start).toBeLessThan(2_000);
  });
});
