import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, it } from "node:test";

import { article, fetchLog, openDatabase, source, type OpenDatabase } from "@slowpaper/db";
import { asc, eq } from "drizzle-orm";

import type { CatalogueSource } from "./Catalogue.ts";
import { politeLimits } from "./FetchFeed.ts";
import { createHostQueue, type Clock } from "./HostQueue.ts";
import { mostSourcesFail, runPass, type PassOptions, type PassSummary } from "./Pass.ts";
import { createRobotsCheck } from "./Robots.ts";

type Route = (request: IncomingMessage, response: ServerResponse) => void;

const rss = readFileSync(new URL("../fixtures/rss.xml", import.meta.url), "utf8");
const gapMs = 10_000;
const hour = 60 * 60 * 1000;
const day = 24 * hour;

function rssItem(id: string, extra = ""): string {
  return (
    `<item><title>Archive story ${id}</title><link>https://archive.example/${id}</link><guid>${id}</guid>` +
    `<pubDate>Sat, 12 Dec 2026 10:00:00 GMT</pubDate>${extra}</item>`
  );
}

function rssOf(...items: string[]): string {
  return (
    '<?xml version="1.0"?><rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel>' +
    `<title>Archive</title><link>https://archive.example</link><description>Stories</description>${items.join("")}` +
    "</channel></rss>"
  );
}

function serve(body: string, headers: Record<string, string> = {}): Route {
  return (_request, response) => {
    response.writeHead(200, { "content-type": "application/rss+xml; charset=utf-8", ...headers });
    response.end(body);
  };
}

describe("ingest pass", () => {
  let server: Server;
  let origin: string;
  let routes: Map<string, Route>;
  let requests: { path: string; headers: IncomingMessage["headers"] }[];
  let database: OpenDatabase;
  let now: number;
  let log: string[];

  const clock: Clock = {
    now: () => now,
    sleep: async (ms) => {
      now += ms;
    },
  };

  function entry(id: string, path: string): CatalogueSource {
    return {
      id,
      publisher: `Publisher ${id}`,
      homepage: origin,
      feedUrl: `${origin}${path}`,
      papers: ["morning-brief"],
      language: "en",
      licenceMode: "link_only",
      licenceEvidence: `${origin}/terms`,
    };
  }

  function pass(catalogue: CatalogueSource[], overrides: Partial<PassOptions> = {}): Promise<PassSummary> {
    const queue = createHostQueue({ gapMs, clock });
    return runPass({
      db: database.db,
      catalogue,
      withdrawnSources: [],
      queue,
      robots: createRobotsCheck(queue),
      clock,
      log: (line) => log.push(line),
      ...overrides,
    });
  }

  function feedRequests(path: string): number {
    return requests.filter((request) => request.path === path).length;
  }

  it("deletes everything stored from a withdrawn source, and nothing of another (spec 015)", async () => {
    routes.set("/a.xml", serve(rssOf(rssItem("a"))));
    routes.set("/b.xml", serve(rssOf(rssItem("b"))));
    await pass([entry("a", "/a.xml"), entry("b", "/b.xml")]);
    now += hour;
    await pass([entry("b", "/b.xml")], { withdrawnSources: ["a"] });

    assert.deepEqual(await database.db.select({ id: source.id }).from(source), [{ id: "b" }]);
    assert.deepEqual(await database.db.selectDistinct({ sourceId: article.sourceId }).from(article), [
      { sourceId: "b" },
    ]);
    assert.deepEqual(await database.db.selectDistinct({ sourceId: fetchLog.sourceId }).from(fetchLog), [
      { sourceId: "b" },
    ]);
  });

  beforeEach(async () => {
    routes = new Map();
    requests = [];
    log = [];
    now = Date.parse("2026-12-13T08:00:00Z");
    server = createServer((request, response) => {
      const path = request.url ?? "/";
      requests.push({ path, headers: request.headers });
      const route = routes.get(path);
      if (route === undefined) {
        response.writeHead(404).end();
        return;
      }
      route(request, response);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    database = await openDatabase();
    await database.migrate();
  });

  afterEach(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await database.close();
  });

  it("stores the feed's article and sends its validators next time, so an unchanged feed costs a 304", async () => {
    routes.set("/feed.xml", (request, response) => {
      if (request.headers["if-none-match"] === '"v1"') {
        response.writeHead(304).end();
        return;
      }
      serve(rss, { etag: '"v1"', "last-modified": "Sun, 13 Dec 2026 07:00:00 GMT" })(request, response);
    });
    const catalogue = [entry("courier", "/feed.xml")];

    const first = await pass(catalogue);
    assert.equal(first.outcomes.fetched, 1);
    assert.equal(first.newArticles, 1);

    now += 60 * 60 * 1000;
    const second = await pass(catalogue);
    assert.equal(second.outcomes.not_modified, 1);
    const conditional = requests.filter((request) => request.path === "/feed.xml")[1];
    assert.equal(conditional?.headers["if-none-match"], '"v1"');
    assert.equal(conditional?.headers["if-modified-since"], "Sun, 13 Dec 2026 07:00:00 GMT");
    assert.equal(conditional?.headers["user-agent"], "Slowpaper-FeedFetcher/0.1");
  });

  it("stores an article once when a feed without validators sends it again, keeping when it was first seen", async () => {
    routes.set("/feed.xml", serve(rss));
    const catalogue = [entry("courier", "/feed.xml")];
    await pass(catalogue);
    const [firstSighting] = await database.db.select().from(article);
    now += 60 * 60 * 1000;
    const second = await pass(catalogue);

    assert.equal(second.newArticles, 0);
    const stored = await database.db.select().from(article);
    assert.equal(stored.length, 1);
    assert.deepEqual(stored[0]?.firstSeenAt, firstSighting?.firstSeenAt);
    assert.ok((stored[0]?.fetchedAt.getTime() ?? 0) > (firstSighting?.fetchedAt.getTime() ?? 0));
  });

  it("keeps only the word count of a full article from a link-only source", async () => {
    routes.set("/feed.xml", serve(rss));
    await pass([entry("courier", "/feed.xml")]);
    const [stored] = await database.db.select().from(article);
    assert.equal(stored?.fullTextWords, 19);
    assert.equal(stored?.standfirst?.startsWith("Fishing boats returned"), true);
    assert.equal(stored?.fullText, null);
  });

  describe("with a source that allows the whole story (spec 014)", () => {
    const licence = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" };
    const whole = rssItem("whole", "<description>&lt;p&gt;The wall held.&lt;/p&gt;</description>");
    const table = rssItem("table", "<description>&lt;table&gt;&lt;/table&gt;</description>");

    function allowing(path: string): CatalogueSource {
      return { ...entry("archive", path), licenceMode: "feed_full_text", fullText: { licence, textIn: "description" } };
    }

    async function storedTexts(): Promise<unknown[]> {
      const rows = await database.db.select({ fullText: article.fullText }).from(article).orderBy(asc(article.guid));
      return rows.map((row) => row.fullText);
    }

    const text = {
      blocks: [{ kind: "paragraph", runs: [{ text: "The wall held." }] }],
      picturesLeftOut: false,
      licence,
    };

    it("stores the whole text, and none for a story it can't show", async () => {
      routes.set("/feed.xml", serve(rssOf(whole, table)));
      await pass([allowing("/feed.xml")]);
      assert.deepEqual(await storedTexts(), [null, text]);
    });

    it("reads an unchanged feed once more when the licence mode changes, and drops the texts when it changes back", async () => {
      routes.set("/feed.xml", (request, response) => {
        if (request.headers["if-none-match"] === '"v1"') {
          response.writeHead(304).end();
          return;
        }
        serve(rssOf(whole), { etag: '"v1"' })(request, response);
      });
      await pass([entry("archive", "/feed.xml")]);
      assert.deepEqual(await storedTexts(), [null]);

      now += hour;
      await pass([allowing("/feed.xml")]);
      assert.deepEqual(await storedTexts(), [text]);

      now += hour;
      await pass([entry("archive", "/feed.xml")]);
      assert.deepEqual(await storedTexts(), [null]);
    });

    it("drops the texts of a source that leaves the catalogue", async () => {
      routes.set("/feed.xml", serve(rssOf(whole)));
      await pass([allowing("/feed.xml")]);
      now += hour;
      await pass([]);
      assert.deepEqual(await storedTexts(), [null]);
    });
  });

  it("never stores the items a source leaves out, by title or by link, and keeps the rest of its feed", async () => {
    const byTitle = rssItem("one").replace("Archive story one", "Guest picture: one");
    const byLink = rssItem("two").replace("archive.example/two", "archive.example/guest-picture/two");
    routes.set("/feed.xml", serve(rssOf(byTitle, byLink, rssItem("three"))));
    const catalogue = [{ ...entry("archive", "/feed.xml"), leavesOut: /^Guest picture: |\/guest-picture\// }];

    const first = await pass(catalogue);
    assert.equal(first.newArticles, 1);
    now += hour;
    const second = await pass(catalogue);
    assert.equal(second.newArticles, 0);
    assert.deepEqual(
      (await database.db.select().from(article)).map((row) => row.guid),
      ["three"],
    );
  });

  it("leaves out an item by its standfirst too, and keeps only what a source is read for", async () => {
    const item = (guid: string, title: string, standfirst: string): string =>
      rssItem(guid, `<description>${standfirst}</description>`).replace(`Archive story ${guid}`, title);
    routes.set(
      "/feed.xml",
      serve(
        rssOf(
          item("title", "Robots at work", "A day on the floor."),
          item("standfirst", "A day on the floor", "What robots change."),
          item("other", "Dinosaurs of the year", "Old bones."),
          item("french", "Robots", "Les robots au travail."),
        ),
      ),
    );
    await pass([{ ...entry("archive", "/feed.xml"), keepsOnly: /robots/i, leavesOut: /\bLes\b/ }]);
    assert.deepEqual((await database.db.select().from(article)).map((row) => row.guid).sort(), ["standfirst", "title"]);
  });

  it("drops the stored pictures of a source set to go without, though its feed is unchanged, and no other's", async () => {
    const image = '<media:content url="https://archive.example/a.jpg" medium="image" width="640"/>';
    const unchanged =
      (id: string): Route =>
      (request, response) => {
        if (request.headers["if-none-match"] === '"v1"') {
          response.writeHead(304).end();
          return;
        }
        serve(rssOf(rssItem(id, image)), { etag: '"v1"' })(request, response);
      };
    routes.set("/feed.xml", unchanged("one"));
    routes.set("/other.xml", unchanged("other"));
    const other = entry("other", "/other.xml");
    const pictures = async (): Promise<unknown[]> =>
      database.db
        .select({ title: article.title, url: article.imageUrl, width: article.imageWidth })
        .from(article)
        .orderBy(asc(article.guid));
    const kept = { title: "Archive story other", url: "https://archive.example/a.jpg", width: 640 };

    await pass([entry("archive", "/feed.xml"), other]);
    assert.deepEqual(await pictures(), [{ ...kept, title: "Archive story one" }, kept]);

    now += hour;
    const without: CatalogueSource[] = [{ ...entry("archive", "/feed.xml"), withoutPictures: true }, other];
    assert.equal((await pass(without)).outcomes.not_modified, 2);
    assert.deepEqual(await pictures(), [{ title: "Archive story one", url: null, width: null }, kept]);

    now += hour;
    routes.set("/feed.xml", serve(rssOf(rssItem("one", image), rssItem("two", image)), { etag: '"v2"' }));
    await pass(without);
    assert.deepEqual(await pictures(), [
      { title: "Archive story one", url: null, width: null },
      kept,
      { title: "Archive story two", url: null, width: null },
    ]);
  });

  it("stores an archive's record with an excerpt in its own words", async () => {
    const filed = "<blockquote><p>Record Group 9: Records of the Harbour</p></blockquote>";
    const words = `${filed}<p>Three men stand on the wall at low tide.</p>`.replaceAll("<", "&lt;");
    routes.set("/feed.xml", serve(rssOf(rssItem("one", `<description>${words}</description>`))));
    await pass([{ ...entry("archive", "/feed.xml"), archiveRecords: true }]);
    assert.deepEqual(await database.db.select({ standfirst: article.standfirst }).from(article), [
      { standfirst: "Three men stand on the wall at low tide." },
    ]);
  });

  it("never has two requests in flight to one host, and spaces them at least the gap apart", async () => {
    routes.set("/one.xml", serve(rss));
    routes.set("/two.xml", serve(rss.replaceAll("courier-2026-0412", "courier-2026-0413")));
    await pass([entry("one", "/one.xml"), entry("two", "/two.xml")]);

    const starts = (await database.db.select().from(fetchLog).orderBy(asc(fetchLog.startedAt))).map((row) =>
      row.startedAt.getTime(),
    );
    assert.equal(starts.length, 2);
    const [first, second] = starts;
    assert.ok(first !== undefined && second !== undefined && second - first >= gapMs);
  });

  it("waits as long as a 429 asks before trying again", async () => {
    routes.set("/feed.xml", (_request, response) => {
      response.writeHead(429, { "retry-after": "7200" }).end();
    });
    const catalogue = [entry("courier", "/feed.xml")];
    const first = await pass(catalogue);
    assert.equal(first.outcomes.error, 1);

    now += 60 * 60 * 1000;
    const second = await pass(catalogue);
    assert.equal(second.outcomes.skipped_backoff, 1);
    assert.equal(feedRequests("/feed.xml"), 1);
  });

  it("stops fetching a feed that answers 410 Gone", async () => {
    routes.set("/feed.xml", (_request, response) => {
      response.writeHead(410).end();
    });
    const catalogue = [entry("courier", "/feed.xml")];
    await pass(catalogue);
    const [row] = await database.db.select().from(source);
    assert.equal(row?.status, "gone");

    now += 60 * 60 * 1000;
    await pass(catalogue);
    assert.equal(feedRequests("/feed.xml"), 1);
  });

  it("logs a timeout, an oversized feed and malformed XML, and still fetches the healthy feed", async () => {
    routes.set("/slow.xml", (request, response) => {
      setTimeout(() => serve(rss)(request, response), 500);
    });
    routes.set("/huge.xml", serve(`${rss}${" ".repeat(5_000)}`));
    routes.set("/broken.xml", serve("<rss><channel><item>"));
    routes.set("/healthy.xml", serve(rss));

    const summary = await pass(
      [
        entry("slow", "/slow.xml"),
        entry("huge", "/huge.xml"),
        entry("broken", "/broken.xml"),
        entry("healthy", "/healthy.xml"),
      ],
      { limits: { ...politeLimits, timeoutMs: 100, maxBytes: 4_000 } },
    );

    assert.equal(summary.outcomes.fetched, 1);
    assert.equal(summary.outcomes.error, 3);
    const errors = Object.fromEntries(
      (await database.db.select().from(fetchLog)).map((row) => [row.sourceId, row.error]),
    );
    assert.equal(errors.slow, "Timed out");
    assert.equal(errors.huge, "Larger than 4000 bytes");
    assert.match(errors.broken ?? "", /^Not a readable feed/);
    assert.equal(errors.healthy, null);
  });

  it("logs why a connection failed, not only that it did", async () => {
    routes.set("/cut.xml", (request) => {
      request.socket.destroy();
    });
    const closed = createServer();
    await new Promise<void>((resolve) => closed.listen(0, resolve));
    const { port } = closed.address() as AddressInfo;
    await new Promise((resolve) => closed.close(resolve));

    await pass([
      entry("cut", "/cut.xml"),
      { ...entry("refused", "/feed.xml"), feedUrl: `http://localhost:${port}/feed.xml` },
    ]);

    const errors = Object.fromEntries(
      (await database.db.select().from(fetchLog)).map((row) => [row.sourceId, row.error]),
    );
    assert.equal(errors.cut, "fetch failed: other side closed");
    assert.match(errors.refused ?? "", /^fetch failed: .*ECONNREFUSED/);
    assert.ok(log.includes("cut: error: fetch failed: other side closed"));
  });

  it("keeps trying a server that never answers every three hours, and one that answers less and less often", async () => {
    const hangUp: Route = (request) => {
      request.socket.destroy();
    };
    routes.set("/silent.xml", hangUp);
    routes.set("/redirect-to-silence.xml", (_request, response) => {
      response.writeHead(302, { location: "/elsewhere.xml" }).end();
    });
    routes.set("/elsewhere.xml", hangUp);
    routes.set("/refusing.xml", (_request, response) => {
      response.writeHead(403).end();
    });
    routes.set("/busy.xml", (_request, response) => {
      response.writeHead(429).end();
    });
    routes.set("/web-page.xml", serve("<!doctype html><title>Not a feed</title>"));
    routes.set("/cut.xml", (request, response) => {
      response.writeHead(200, { "content-type": "application/rss+xml" });
      response.write("<rss>", () => request.socket.destroy());
    });
    const unanswered = ["silent", "redirect-to-silence"];
    const answered = ["refusing", "busy", "web-page", "cut"];
    const catalogue = [...unanswered, ...answered].map((id) => entry(id, `/${id}.xml`));
    const tries = new Map<string, number[]>(catalogue.map(({ id }) => [id, []]));
    const start = now;

    for (let run = 0; run < 16; run += 1) {
      // Each pass starts a few seconds earlier in its hour than the one before.
      now = start + run * (hour - 5_000);
      requests = [];
      await pass(catalogue);
      for (const [id, runs] of tries) {
        if (feedRequests(`/${id}.xml`) > 0) {
          runs.push(run);
        }
      }
    }

    for (const id of unanswered) {
      assert.deepEqual(tries.get(id), [0, 1, 4, 7, 10, 13], id);
    }
    for (const id of answered) {
      assert.deepEqual(tries.get(id), [0, 1, 4, 9], id);
    }
  });

  it("skips a feed that robots.txt disallows without requesting it", async () => {
    routes.set("/robots.txt", (_request, response) => {
      response.writeHead(200, { "content-type": "text/plain" }).end("User-agent: *\nDisallow: /private/\n");
    });
    routes.set("/private/feed.xml", serve(rss));
    const summary = await pass([entry("courier", "/private/feed.xml")]);
    assert.equal(summary.outcomes.skipped_robots, 1);
    assert.equal(feedRequests("/private/feed.xml"), 0);
  });

  it("pauses a source that leaves the catalogue", async () => {
    routes.set("/feed.xml", serve(rss));
    await pass([entry("courier", "/feed.xml"), entry("other", "/other.xml")]);
    await pass([entry("courier", "/feed.xml")]);
    const other = await database.db.select().from(source).where(eq(source.id, "other"));
    assert.equal(other[0]?.status, "paused");
  });

  it("deletes articles first seen more than 30 days ago", async () => {
    routes.set("/feed.xml", serve(rss));
    await pass([entry("courier", "/feed.xml")]);
    now += 31 * 24 * 60 * 60 * 1000;
    routes.set(
      "/feed.xml",
      serve(rss.replaceAll("courier-2026-0412", "courier-2027-0001").replace("harbour-reopens", "harbour-two")),
    );
    const later = await pass([entry("courier", "/feed.xml")]);
    assert.equal(later.deletedArticles, 1);
    assert.equal((await database.db.select().from(article)).length, 1);
  });

  it("keeps an article for as long as its feed lists it, so it never comes back as new", async () => {
    routes.set("/feed.xml", serve(rssOf(rssItem("one"), rssItem("two"))));
    const catalogue = [entry("archive", "/feed.xml")];
    await pass(catalogue);
    const firstSeen = (await database.db.select().from(article)).map((row) => row.firstSeenAt);

    for (const days of [20, 31, 31]) {
      now += days * day;
      const later = await pass(catalogue);
      assert.equal(later.deletedArticles, 0);
      assert.equal(later.newArticles, 0);
    }
    assert.deepEqual(
      (await database.db.select().from(article)).map((row) => row.firstSeenAt),
      firstSeen,
    );
  });

  it("keeps an unchanged feed's articles while it answers 304 or fails, however long that lasts", async () => {
    const catalogue = [entry("archive", "/feed.xml"), entry("busy", "/busy.xml")];
    routes.set("/feed.xml", serve(rssOf(rssItem("one"))));
    routes.set("/busy.xml", serve(rss));
    await pass(catalogue);

    now += 31 * day;
    routes.set("/feed.xml", (_request, response) => response.writeHead(304).end());
    assert.equal((await pass(catalogue)).deletedArticles, 0);
    now += 31 * day;
    routes.set("/feed.xml", (_request, response) => response.writeHead(500).end());
    assert.equal((await pass(catalogue)).deletedArticles, 0);
    now += day;
    routes.set("/feed.xml", serve(rssOf(rssItem("one"), rssItem("two"))));
    assert.equal((await pass(catalogue)).newArticles, 1);
  });

  it("deletes a source's old articles once the source has left the catalogue", async () => {
    routes.set("/feed.xml", serve(rssOf(rssItem("one"))));
    await pass([entry("archive", "/feed.xml")]);
    now += 31 * day;
    assert.equal((await pass([])).deletedArticles, 1);
  });

  it("stores a feed's articles whatever widths and invisible characters it gives them", async () => {
    const image = (width: string): string =>
      `<media:content url="https://archive.example/a.jpg" medium="image" width="${width}"/>`;
    routes.set(
      "/odd.xml",
      serve(rssOf(rssItem("half", image("640.5")), rssItem("huge", image("99999999999")), rssItem("n\u0000ul"))),
    );
    routes.set("/healthy.xml", serve(rss));

    const summary = await pass([entry("odd", "/odd.xml"), entry("healthy", "/healthy.xml")]);

    assert.equal(summary.outcomes.fetched, 2);
    assert.equal(summary.newArticles, 4);
    const stored = await database.db.select().from(article).where(eq(article.sourceId, "odd")).orderBy(article.guid);
    assert.deepEqual(
      stored.map((row) => [row.guid, row.imageWidth]),
      [
        ["half", 641],
        ["huge", null],
        ["nul", null],
      ],
    );
  });

  it("logs a feed whose article the database refuses, and still stores the healthy feed", async () => {
    // Too long for the index on guids, and random, so that compression cannot shorten it.
    const guid = randomBytes(8_000).toString("hex");
    routes.set("/odd.xml", serve(rssOf(rssItem("odd").replace("<guid>odd", `<guid>${guid}`))));
    routes.set("/healthy.xml", serve(rss));

    const summary = await pass([entry("odd", "/odd.xml"), entry("healthy", "/healthy.xml")]);

    assert.equal(summary.outcomes.fetched, 1);
    assert.equal(summary.outcomes.error, 1);
    assert.equal(summary.newArticles, 1);
    const [failure] = await database.db.select().from(fetchLog).where(eq(fetchLog.sourceId, "odd"));
    assert.match(failure?.error ?? "", /^Could not be stored: index row/);
    assert.ok((failure?.error ?? "").length < 300);
    const [row] = await database.db.select().from(source).where(eq(source.id, "odd"));
    assert.equal(row?.consecutiveFailures, 1);
  });

  it("says that most sources fail only when more than half of the catalogue gave nothing", async () => {
    routes.set("/one.xml", serve(rss));
    routes.set("/two.xml", (_request, response) => response.writeHead(304).end());
    const half = [
      entry("one", "/one.xml"),
      entry("two", "/two.xml"),
      entry("three", "/3.xml"),
      entry("four", "/4.xml"),
    ];

    const even = await pass(half);
    assert.deepEqual(even.failing, ["three", "four"]);
    assert.equal(mostSourcesFail(even), false);

    const most = await pass([...half, entry("five", "/5.xml")]);
    assert.deepEqual(most.failing, ["three", "four", "five"]);
    assert.equal(mostSourcesFail(most), true);
  });

  it("goes on counting a source as failing while it backs off and after it is gone", async () => {
    routes.set("/gone.xml", (_request, response) => response.writeHead(410).end());
    const catalogue = [entry("down", "/down.xml"), entry("gone", "/gone.xml")];
    await pass(catalogue);
    now += hour;
    await pass(catalogue);
    now += hour;
    const third = await pass(catalogue);
    assert.equal(third.outcomes.skipped_backoff, 1);
    assert.deepEqual(third.failing, ["down", "gone"]);
    assert.equal(mostSourcesFail(third), true);
  });

  it("stops the pass when the database cannot be written", async () => {
    routes.set("/feed.xml", serve(rss));
    await database.close();
    await assert.rejects(pass([entry("courier", "/feed.xml")]));
    database = await openDatabase();
  });
});
