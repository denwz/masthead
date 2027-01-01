import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  type FullText,
  itemsOf,
  parseEditionBundle,
  parseFullTexts,
  parseShelf,
  parseSiteLists,
  parseStoryPool,
  siteListsPath,
  siteListsVersion,
  type StarterPaper,
  starterPapers,
} from "@slowpaper/core";
import { article, edition, type LicenceMode, openDatabase, type OpenDatabase, source } from "@slowpaper/db";
import { eq } from "drizzle-orm";

import { deliver, type DeliveryDependencies } from "./Deliver.ts";
import { folderStorage, type FolderStorage } from "./FolderStorage.ts";
import {
  datedPath,
  type EditionStorage,
  fullTextSourcesPath,
  hourPath,
  hourTextsPath,
  latestPath,
  poolId,
  shelfPath,
} from "./Storage.ts";

const minute = 60 * 1000;
const hour = 60 * minute;
const day = 24 * hour;
/** 05:02 UTC on 10 January 2027: the run of 05Z, the hour that serves 06:30 in London. */
const buildTime = Date.UTC(2027, 0, 10, 5, 2);
/** A Paper fed by the one test source, so each test controls exactly what it prints. */
const harbourGazette: StarterPaper = {
  id: "harbour-gazette",
  name: "The Harbour Gazette",
  description: "News from the harbour.",
  sections: [{ id: "news", name: "News", budget: 6, sourceIds: ["harbour"] }],
  deliveryTime: "06:30",
  timezone: "Europe/London",
};
/** A Paper whose one source never prints, so it is quiet every day. */
const quietQuarterly: StarterPaper = {
  ...harbourGazette,
  id: "quiet-quarterly",
  name: "The Quiet Quarterly",
  sections: [{ id: "news", name: "News", budget: 6, sourceIds: ["nowhere"] }],
};
const dated = datedPath("harbour-gazette", "2027-01-10");
const latest = latestPath("harbour-gazette");
const hourly = hourPath("harbour-gazette", "2027-01-10T05");

describe("deliver", () => {
  let database: OpenDatabase;
  let root: string;
  let storage: FolderStorage;
  let logged: string[];

  function dependencies(now: number, overrides: Partial<DeliveryDependencies> = {}): DeliveryDependencies {
    return {
      db: database.db,
      storage,
      papers: [harbourGazette],
      withdrawnSources: [],
      siteLists: { version: siteListsVersion, countries: {} },
      clock: () => now,
      log: (message) => logged.push(message),
      note: () => undefined,
      ...overrides,
    };
  }

  async function readLatest(): Promise<string> {
    return (await storage.get(latest)) as string;
  }

  /** The folder storage, refusing to write any path that matches. */
  function refusing(pattern: RegExp): EditionStorage {
    return {
      description: `a store that refuses ${pattern.source}`,
      put: async (path, body, options) => {
        if (pattern.test(path)) {
          throw new Error(`storage refused ${path}`);
        }
        return storage.put(path, body, options);
      },
      get: (path) => storage.get(path),
      list: (folder) => storage.list(folder),
      remove: (paths) => storage.remove(paths),
    };
  }

  async function readShelf() {
    const parsed = parseShelf(JSON.parse((await storage.get(shelfPath)) as string));
    assert.ok(parsed.ok);
    return parsed.shelf;
  }

  beforeEach(async () => {
    database = await openDatabase();
    await database.migrate();
    root = await mkdtemp(join(tmpdir(), "slowpaper-deliver-"));
    storage = folderStorage(root);
    logged = [];
    await database.db.insert(source).values({
      id: "harbour",
      publisher: "The Harbour Courier",
      homepage: "https://harbour.example",
      feedUrl: "https://harbour.example/feed.xml",
      papers: ["morning-brief"],
      language: "en",
      licenceMode: "link_only",
      licenceEvidence: "https://harbour.example/terms",
    });
    await database.db.insert(article).values({
      sourceId: "harbour",
      guid: "storms",
      canonicalUrl: "https://harbour.example/storms",
      title: "Coastal towns agree a shared plan to hold back winter storms",
      standfirst: "Six councils will share the cost of new sea walls, with work starting before the spring tides.",
      publishedAt: new Date(buildTime - 3 * hour),
      firstSeenAt: new Date(buildTime - 3 * hour),
      fetchedAt: new Date(buildTime - 3 * hour),
    });
  });

  afterEach(async () => {
    await database.close();
    await rm(root, { recursive: true, force: true });
  });

  it("publishes the hour's Edition at its hourly path and as the latest, with their Cache-Control", async () => {
    const report = await deliver(dependencies(buildTime));

    assert.equal(report.hour, "2027-01-10T05");
    assert.deepEqual(report.published, [{ paperId: "harbour-gazette", storyCount: 1 }]);
    const parsed = parseEditionBundle(JSON.parse(await readLatest()));
    assert.equal(parsed.ok, true);
    assert.equal(await storage.get(hourly), await readLatest());
    assert.equal(await storage.cacheControl(hourly), "public, max-age=86400");
    assert.equal(await storage.cacheControl(latest), "public, max-age=60");
    const [row] = await database.db.select().from(edition).where(eq(edition.paperId, "harbour-gazette"));
    assert.deepEqual(
      { ...row, id: 0 },
      {
        id: 0,
        paperId: "harbour-gazette",
        date: "2027-01-10",
        hour: "2027-01-10T05",
        cutoff: new Date(buildTime),
        builtAt: new Date(buildTime),
        publishedAt: new Date(buildTime),
        path: hourly,
        removedAt: null,
      },
    );
  });

  it("publishes every hour, as at 14:10 UTC, with a row per Paper and the pool for the hour", async () => {
    const report = await deliver(
      dependencies(Date.UTC(2027, 0, 10, 14, 10), { papers: [harbourGazette, quietQuarterly] }),
    );

    assert.equal(report.hour, "2027-01-10T14");
    assert.ok(await storage.get(hourPath("harbour-gazette", "2027-01-10T14")));
    assert.ok(await storage.get(hourPath("quiet-quarterly", "2027-01-10T14")));
    assert.ok(await storage.get(hourPath(poolId, "2027-01-10T14")));
    const rows = await database.db.select({ paperId: edition.paperId, hour: edition.hour }).from(edition);
    assert.deepEqual(rows.map((row) => `${row.paperId} ${row.hour}`).sort(), [
      "harbour-gazette 2027-01-10T14",
      "pool 2027-01-10T14",
      "quiet-quarterly 2027-01-10T14",
    ]);
  });

  it("keeps the first Edition from the hour serving the Paper's own 06:30 as its dated Edition", async () => {
    await deliver(dependencies(buildTime - hour));
    assert.equal(await storage.get(dated), null);

    await deliver(dependencies(buildTime));
    const first = await storage.get(dated);
    assert.equal(first, await storage.get(hourly));
    assert.equal(await storage.cacheControl(dated), "public, max-age=86400");

    await deliver(dependencies(buildTime + hour));
    assert.equal(await storage.get(dated), first);
  });

  it("builds nothing again within the hour", async () => {
    await deliver(dependencies(buildTime));
    const bytes = await storage.get(hourly);
    const rows = await database.db.select().from(edition);
    await database.db.insert(article).values({
      sourceId: "harbour",
      guid: "ferry",
      canonicalUrl: "https://harbour.example/ferry",
      title: "The winter ferry timetable starts on Monday",
      publishedAt: new Date(buildTime + 10 * minute),
      firstSeenAt: new Date(buildTime + 10 * minute),
      fetchedAt: new Date(buildTime + 10 * minute),
    });

    const report = await deliver(dependencies(buildTime + 40 * minute));

    assert.deepEqual(report, {
      hour: "2027-01-10T05",
      published: [],
      failed: [],
      publishedLate: [],
      shelf: "unchanged",
      pool: "unchanged",
      siteLists: "unchanged",
      textsFailed: [],
      withdrawal: "unchanged",
      removed: 0,
      missed: [],
    });
    assert.equal(await storage.get(hourly), bytes);
    assert.equal(await readLatest(), bytes);
    assert.deepEqual(await database.db.select().from(edition), rows);
  });

  it("leaves out what the same hour's Edition the day before printed, not the hour before's", async () => {
    await deliver(dependencies(buildTime));
    await deliver(dependencies(buildTime + day - hour));
    await deliver(dependencies(buildTime + day));

    const parsed = parseEditionBundle(JSON.parse(await readLatest()));
    assert.ok(parsed.ok);
    assert.equal(parsed.bundle.edition.windowStart, buildTime);
    assert.equal(parsed.bundle.edition.storyCount, 0);
  });

  it("fills a place with a story its last three Editions didn't print, once (spec 015)", async () => {
    // Three stories from one source on one day, which prints two of them: the oldest finds no place.
    await database.db.insert(article).values(
      [
        { guid: "ferry", title: "The winter ferry timetable starts on Monday", ago: 2 * hour },
        { guid: "library", title: "Kelmouth library reopens with a room for local history", ago: hour },
      ].map(({ guid, title, ago }) => ({
        sourceId: "harbour",
        guid,
        canonicalUrl: `https://harbour.example/${guid}`,
        title,
        publishedAt: new Date(buildTime - ago),
        firstSeenAt: new Date(buildTime - ago),
        fetchedAt: new Date(buildTime - ago),
      })),
    );
    const printedOn = async (days: number): Promise<{ address: string; filled: boolean }[]> => {
      await deliver(dependencies(buildTime + days * day));
      const parsed = parseEditionBundle(JSON.parse(await readLatest()));
      assert.ok(parsed.ok);
      return itemsOf(parsed.bundle.edition).map((item) => ({
        address: item.article.canonicalUrl.replace("https://harbour.example/", ""),
        filled: item.reasons.some((reason) => reason.kind === "filled"),
      }));
    };
    assert.deepEqual(await printedOn(0), [
      { address: "library", filled: false },
      { address: "ferry", filled: false },
    ]);
    assert.deepEqual(await printedOn(1), [{ address: "storms", filled: true }]);
    assert.deepEqual(await printedOn(2), []);
  });

  it("reports Editions and the pool published after the on-time mark, in that run only", async () => {
    // 14:41 UTC, 11 minutes after 14:30.
    const report = await deliver(dependencies(Date.UTC(2027, 0, 10, 14, 41)));
    assert.deepEqual(report.publishedLate, [
      { paperId: "harbour-gazette", minutesLate: 11 },
      { paperId: poolId, minutesLate: 11 },
    ]);

    const next = await deliver(dependencies(Date.UTC(2027, 0, 10, 14, 50)));
    assert.deepEqual(next.publishedLate, []);
  });

  it("delivers the hour it is given, cut off within that hour, as a fallback run GitHub starts late does", async () => {
    // A fallback meant for 05:50 starts at 06:20: it delivers 05Z, late, and leaves 06Z to the hourly run.
    const report = await deliver(dependencies(Date.UTC(2027, 0, 10, 6, 20), { hour: "2027-01-10T05" }));
    assert.equal(report.hour, "2027-01-10T05");
    assert.deepEqual(report.publishedLate, [
      { paperId: "harbour-gazette", minutesLate: 50 },
      { paperId: poolId, minutesLate: 50 },
    ]);
    assert.equal(await storage.get(hourPath("harbour-gazette", "2027-01-10T06")), null);
    const cutoffs = await database.db.select({ cutoff: edition.cutoff }).from(edition);
    assert.deepEqual(
      cutoffs.map((row) => row.cutoff.getTime()),
      [Date.UTC(2027, 0, 10, 5, 59, 59, 999), Date.UTC(2027, 0, 10, 5, 59, 59, 999)],
    );
  });

  it("names the hours before its own that no run published, once", async () => {
    assert.deepEqual((await deliver(dependencies(buildTime))).missed, []);
    assert.deepEqual((await deliver(dependencies(buildTime + hour))).missed, []);

    const after = await deliver(dependencies(buildTime + 4 * hour));
    const hours = ["2027-01-10T07", "2027-01-10T08"];
    assert.deepEqual(after.missed, [
      { paperId: "harbour-gazette", hours },
      { paperId: poolId, hours },
    ]);

    assert.deepEqual((await deliver(dependencies(buildTime + 4 * hour + 10 * minute))).missed, []);
    assert.deepEqual((await deliver(dependencies(buildTime + 5 * hour))).missed, []);
  });

  it("does not miss the hours from before a Paper's first Edition", async () => {
    await deliver(dependencies(buildTime));
    const report = await deliver(dependencies(buildTime + hour, { papers: [harbourGazette, quietQuarterly] }));
    assert.deepEqual(report.missed, []);
  });

  it("names a missed hour of the one Paper whose build failed", async () => {
    const papers = [harbourGazette, quietQuarterly];
    await deliver(dependencies(buildTime, { papers }));
    await deliver(dependencies(buildTime + hour, { papers, storage: refusing(/quiet-quarterly/) }));
    const report = await deliver(dependencies(buildTime + 2 * hour, { papers }));
    assert.deepEqual(report.missed, [{ paperId: "quiet-quarterly", hours: ["2027-01-10T06"] }]);
  });

  it("leaves the latest Edition and pool alone when a fallback run fills in an earlier hour", async () => {
    await deliver(dependencies(buildTime));
    await deliver(dependencies(buildTime + 2 * hour));
    const newest = await readLatest();
    const newestPool = await storage.get(latestPath(poolId));

    const late = await deliver(dependencies(buildTime + 2 * hour + 10 * minute, { hour: "2027-01-10T06" }));

    assert.equal(late.published.length, 1);
    assert.equal(late.pool, "published");
    assert.ok(await storage.get(hourPath("harbour-gazette", "2027-01-10T06")));
    assert.ok(await storage.get(hourPath(poolId, "2027-01-10T06")));
    assert.equal(await readLatest(), newest);
    assert.equal(await storage.get(latestPath(poolId)), newestPool);
    assert.deepEqual(late.missed, []);
  });

  it("publishes an Edition a stopped run left in storage as it is", async () => {
    await deliver(dependencies(buildTime));
    const bytes = await storage.get(hourly);
    await database.db.delete(edition);
    await storage.put(latest, "yesterday", { cacheControl: "public, max-age=60", overwrite: true });

    const report = await deliver(dependencies(buildTime + 5 * minute));

    assert.equal(report.published.length, 1);
    assert.equal(await storage.get(hourly), bytes);
    assert.equal(await readLatest(), bytes);
    const [row] = await database.db.select().from(edition).where(eq(edition.paperId, "harbour-gazette"));
    assert.deepEqual(row?.cutoff, new Date(buildTime));
    assert.deepEqual(row?.builtAt, new Date(buildTime + 5 * minute));
  });

  it("fails a build rather than publish an unusable stored Edition", async () => {
    await storage.put(hourly, '{"version":99}', { cacheControl: "x", overwrite: false });
    const report = await deliver(dependencies(buildTime));
    assert.deepEqual(report.failed, [{ paperId: "harbour-gazette" }]);
    assert.match(logged.join("\n"), /Building The Harbour Gazette for 2027-01-10T05Z failed/);
    assert.equal(await storage.get(latest), null);
  });

  it("builds without the previous Edition when storage has lost it or it is unusable, and says so", async () => {
    await deliver(dependencies(buildTime));
    await rm(join(root, hourly));
    await deliver(dependencies(buildTime + day));
    assert.match(logged[0] ?? "", /previous Edition of harbour-gazette is missing/);

    await storage.put(hourPath("harbour-gazette", "2027-01-11T05"), "{}", { cacheControl: "x", overwrite: true });
    await deliver(dependencies(buildTime + 2 * day));
    assert.match(logged[1] ?? "", /previous Edition of harbour-gazette at .* is unusable/);
    assert.equal((await database.db.select().from(edition).where(eq(edition.paperId, "harbour-gazette"))).length, 3);
  });

  it("publishes every Starter Paper, each with its own Sections", async () => {
    const report = await deliver(dependencies(buildTime, { papers: starterPapers }));

    assert.deepEqual(
      report.published.map((entry) => entry.paperId),
      starterPapers.map((paper) => paper.id),
    );
    for (const paper of starterPapers) {
      const parsed = parseEditionBundle(JSON.parse((await storage.get(latestPath(paper.id))) as string));
      assert.ok(parsed.ok, paper.id);
      assert.deepEqual(
        parsed.bundle.paper.sections.map((section) => section.name),
        paper.sections.map((section) => section.name),
      );
    }
  });

  it("publishes the other Papers when one fails, and names the one that failed", async () => {
    const report = await deliver(
      dependencies(buildTime, { storage: refusing(/quiet-quarterly/), papers: [quietQuarterly, harbourGazette] }),
    );

    assert.deepEqual(report.failed, [{ paperId: "quiet-quarterly" }]);
    assert.deepEqual(
      report.published.map((entry) => entry.paperId),
      ["harbour-gazette"],
    );
    assert.match(logged.join("\n"), /Building The Quiet Quarterly for 2027-01-10T05Z failed/);
  });

  it("writes the shelf: every Paper in order, each lead the lead of its latest Edition, with its cutoff", async () => {
    const report = await deliver(dependencies(buildTime, { papers: [harbourGazette, quietQuarterly] }));

    assert.equal(report.shelf, "written");
    assert.equal(await storage.cacheControl(shelfPath), "public, max-age=60");
    const shelf = await readShelf();
    assert.deepEqual(
      shelf.entries.map((entry) => [entry.paperId, entry.name]),
      [
        ["harbour-gazette", "The Harbour Gazette"],
        ["quiet-quarterly", "The Quiet Quarterly"],
      ],
    );
    const latestBundle = parseEditionBundle(JSON.parse(await readLatest()));
    assert.ok(latestBundle.ok);
    const lead = latestBundle.bundle.edition.frontPage[0]?.article;
    assert.deepEqual(shelf.entries[0]?.frontPage, {
      date: "2027-01-10",
      cutoff: buildTime,
      lead: {
        headline: lead?.title,
        standfirst: lead?.standfirst,
        source: "The Harbour Courier",
        imageUrl: null,
      },
      next: [],
    });
    assert.equal(shelf.entries[1]?.frontPage, null);
  });

  it("keeps a quiet Paper's last front page, with its date, and leaves the shelf alone when nothing changed", async () => {
    await deliver(dependencies(buildTime));
    const before = await storage.get(shelfPath);

    const report = await deliver(dependencies(buildTime + day));

    assert.equal(report.published[0]?.storyCount, 0);
    assert.equal(report.shelf, "unchanged");
    assert.equal(await storage.get(shelfPath), before);
    assert.equal((await readShelf()).entries[0]?.frontPage?.date, "2027-01-10");
  });

  it("writes the shelf afresh over an unusable one, and leaves out an unusable latest Edition, saying so", async () => {
    await deliver(dependencies(buildTime));
    await storage.put(shelfPath, '{"version":0}', { cacheControl: "x", overwrite: true });
    await storage.put(latest, '{"version":0}', { cacheControl: "x", overwrite: true });

    const report = await deliver(dependencies(buildTime + 5 * minute));

    assert.equal(report.shelf, "written");
    assert.equal((await readShelf()).entries[0]?.frontPage, null);
    assert.match(logged.join("\n"), /The latest Edition of harbour-gazette is unusable for the shelf/);
    assert.match(logged.join("\n"), /The shelf in storage is unusable and is written afresh/);
  });

  it("reads a latest Edition with reasons this build does not know, leaving them out and saying so", async () => {
    await deliver(dependencies(buildTime));
    const stored = JSON.parse((await storage.get(latest)) as string) as {
      edition: { frontPage: { reasons: unknown[] }[] };
    };
    stored.edition.frontPage[0]?.reasons.push({ kind: "followed" });
    await storage.put(latest, JSON.stringify(stored), { cacheControl: "x", overwrite: true });

    await deliver(dependencies(buildTime + 5 * minute));

    assert.match(
      logged.join("\n"),
      /Left out reasons this build does not read \(followed\) in papers\/harbour-gazette/,
    );
  });

  it("fails the shelf, after publishing every Paper, when it cannot be written", async () => {
    const report = await deliver(dependencies(buildTime, { storage: refusing(/shelf/) }));

    assert.equal(report.published.length, 1);
    assert.equal(report.shelf, "failed");
    assert.match(logged.join("\n"), /Writing the shelf failed/);
  });

  it("publishes the hour's story pool at its hourly path and as the latest, once an hour", async () => {
    const report = await deliver(dependencies(buildTime));

    assert.equal(report.pool, "published");
    const latestPool = (await storage.get(latestPath(poolId))) as string;
    assert.equal(await storage.get(hourPath(poolId, "2027-01-10T05")), latestPool);
    assert.equal(await storage.cacheControl(latestPath(poolId)), "public, max-age=60");
    const parsed = parseStoryPool(JSON.parse(latestPool));
    assert.equal(parsed.ok, true);
    assert.deepEqual(parsed.ok && parsed.pool.sources, { harbour: "The Harbour Courier" });
    assert.equal(parsed.ok && parsed.pool.date, "2027-01-10");
    assert.equal(parsed.ok && parsed.pool.cutoff, buildTime);
    assert.deepEqual(parsed.ok && parsed.pool.stories.map((story) => story.articles[0]?.title), [
      "Coastal towns agree a shared plan to hold back winter storms",
    ]);

    assert.equal((await deliver(dependencies(buildTime + 15 * minute))).pool, "unchanged");
    assert.equal((await deliver(dependencies(buildTime + hour))).pool, "published");
  });

  it("writes the lists of suggested sites when they change, and the pool names what they hold (spec 022)", async () => {
    const site = {
      url: "https://courier.example/rss",
      name: "The Courier",
      publisher: "The Courier",
      language: "en",
      about: "Regional, the harbour",
      small: false,
      ticked: true,
      termsRead: "2027-01-01",
    };
    const siteLists = { version: siteListsVersion, countries: { NL: [site] } } as const;
    const listsNamed = async (): Promise<unknown> => {
      const parsed = parseStoryPool(JSON.parse((await storage.get(latestPath(poolId))) as string));
      return parsed.ok && parsed.pool.siteLists;
    };
    const run = async (now: number, overrides: Partial<DeliveryDependencies>): Promise<string> =>
      (await deliver(dependencies(now, overrides))).siteLists;

    assert.equal(await run(buildTime, { siteLists }), "written");
    assert.equal(await storage.cacheControl(siteListsPath), "public, max-age=60");
    const first = await listsNamed();
    assert.match(String(first), /^[0-9a-f]{16}$/);
    assert.deepEqual(parseSiteLists(JSON.parse((await storage.get(siteListsPath)) as string)), {
      ok: true,
      lists: { ...siteLists, name: first },
    });

    assert.equal(await run(buildTime + hour, { siteLists }), "unchanged");
    assert.equal(await listsNamed(), first);

    assert.equal(await run(buildTime + 2 * hour, {}), "written");
    assert.notEqual(await listsNamed(), first);
  });

  it("publishes the pool without naming the lists when they can't be written, and says so", async () => {
    const report = await deliver(dependencies(buildTime, { storage: refusing(/site-lists/) }));

    assert.equal(report.siteLists, "failed");
    assert.equal(report.pool, "published");
    const parsed = parseStoryPool(JSON.parse((await storage.get(latestPath(poolId))) as string));
    assert.equal(parsed.ok && parsed.pool.siteLists, null);
    assert.match(logged.join("\n"), /Writing the lists of suggested sites failed/);
  });

  it("publishes a pool a stopped run left as it is", async () => {
    const stored = '{"version":1,"date":"2027-01-10","cutoff":1,"sources":{},"stories":[]}\n';
    await storage.put(hourPath(poolId, "2027-01-10T05"), stored, { cacheControl: "x", overwrite: false });

    const report = await deliver(dependencies(buildTime));

    assert.equal(report.pool, "published");
    assert.equal(await storage.get(latestPath(poolId)), stored);
  });

  it("dates the pool in UTC when there are no Starter Papers", async () => {
    await deliver(dependencies(Date.UTC(2027, 0, 10, 23, 30), { papers: [] }));
    const parsed = parseStoryPool(JSON.parse((await storage.get(latestPath(poolId))) as string));
    assert.equal(parsed.ok && parsed.pool.date, "2027-01-10");
  });

  it("fails the pool, after publishing every Paper and the shelf, when it cannot be written", async () => {
    const report = await deliver(dependencies(buildTime, { storage: refusing(/^papers\/pool\//) }));

    assert.equal(report.published.length, 1);
    assert.equal(report.shelf, "written");
    assert.equal(report.pool, "failed");
    assert.match(logged.join("\n"), /Publishing the story pool failed/);
  });

  describe("when a publisher asks us to stop (spec 015)", () => {
    const gone = { withdrawnSources: ["harbour"] };
    const published = async (): Promise<string[]> => {
      const folders = ["harbour-gazette", poolId].flatMap((id) => [`papers/${id}`, `papers/${id}/hours`]);
      const paths = [shelfPath];
      for (const folder of [...folders, "papers/harbour-gazette/editions"]) {
        paths.push(...(await storage.list(folder)).map((name) => `${folder}/${name}`));
      }
      return Promise.all(paths.map(async (path) => `${path} ${await storage.get(path)}`));
    };

    it("takes its stories out of every published file and the shelf, once, and leaves the files in place", async () => {
      await deliver(dependencies(buildTime));
      const before = await published();
      assert.equal(before.filter((file) => /Coastal towns/.test(file)).length, 6);

      await database.db.delete(source).where(eq(source.id, "harbour"));
      const report = await deliver(dependencies(buildTime + 10 * minute, gone));

      assert.equal(report.withdrawal, "done");
      const after = await published();
      assert.equal(after.length, before.length);
      assert.doesNotMatch(after.join("\n"), /Coastal towns|Harbour Courier/);
      const parsed = parseEditionBundle(JSON.parse(await readLatest()));
      assert.equal(parsed.ok && parsed.bundle.edition.storyCount, 0);
      assert.equal(await storage.cacheControl(latest), "public, max-age=60");
      assert.equal((await deliver(dependencies(buildTime + 20 * minute, gone))).withdrawal, "unchanged");
    });

    it("deletes a file it can't read that names the source, and leaves one that doesn't", async () => {
      await deliver(dependencies(buildTime));
      await database.db.delete(source).where(eq(source.id, "harbour"));
      const options = { cacheControl: "x", overwrite: true };
      await storage.put(datedPath("harbour-gazette", "2026-12-01"), '{"sourceId":"harbour"}', options);
      await storage.put(datedPath("harbour-gazette", "2026-12-02"), '{"sourceId":"valley"}', options);
      await storage.put(datedPath("harbour-gazette", "2026-12-03"), 'cut off "harbour"', options);
      await deliver(dependencies(buildTime + 10 * minute, gone));
      assert.equal(await storage.get(datedPath("harbour-gazette", "2026-12-01")), null);
      assert.equal(await storage.get(datedPath("harbour-gazette", "2026-12-03")), null);
      assert.equal(await storage.get(datedPath("harbour-gazette", "2026-12-02")), '{"sourceId":"valley"}');
    });

    it("takes the story off a quiet Paper's shelf in the next run when writing the shelf failed", async () => {
      await deliver(dependencies(buildTime));
      await database.db.delete(source).where(eq(source.id, "harbour"));
      const refused = { ...gone, storage: refusing(/shelf/) };
      assert.equal((await deliver(dependencies(buildTime + 10 * minute, refused))).shelf, "failed");
      assert.match((await storage.get(shelfPath)) ?? "", /Coastal towns/);

      assert.equal((await deliver(dependencies(buildTime + 20 * minute, gone))).withdrawal, "done");
      assert.doesNotMatch((await storage.get(shelfPath)) ?? "", /Coastal towns/);
      assert.equal((await deliver(dependencies(buildTime + 30 * minute, gone))).withdrawal, "unchanged");
    });

    it("takes a source out once more after it was allowed again", async () => {
      await deliver(dependencies(buildTime));
      const [kept] = await database.db.delete(source).where(eq(source.id, "harbour")).returning();
      assert.ok(kept);
      const before = await storage.get(latest);
      await deliver(dependencies(buildTime + 10 * minute, gone));
      await deliver(dependencies(buildTime + 20 * minute));
      await storage.put(latest, before ?? "", { cacheControl: "x", overwrite: true });

      const noted: string[] = [];
      const note = (message: string): void => {
        noted.push(message);
      };
      assert.equal((await deliver(dependencies(buildTime + 30 * minute, { ...gone, note }))).withdrawal, "done");
      assert.doesNotMatch(await readLatest(), /Coastal towns/);
      assert.ok(noted.includes("Took the stories of withdrawn sources out of 1 published files."));
    });

    it("tries again in the next run when recording what it did failed", async () => {
      await deliver(dependencies(buildTime));
      await database.db.delete(source).where(eq(source.id, "harbour"));
      const refused = { ...gone, storage: refusing(/withdrawn-sources/) };
      assert.equal((await deliver(dependencies(buildTime + 10 * minute, refused))).withdrawal, "failed");
      assert.equal((await deliver(dependencies(buildTime + 20 * minute, gone))).withdrawal, "done");
    });

    it("fails the run and tries again in the next, while the ingest pass hasn't deleted the source", async () => {
      await deliver(dependencies(buildTime));
      assert.equal((await deliver(dependencies(buildTime + 10 * minute, gone))).withdrawal, "failed");
      assert.match(logged.join("\n"), /Withdrawing sources failed/);
      await database.db.delete(source).where(eq(source.id, "harbour"));
      assert.equal((await deliver(dependencies(buildTime + 20 * minute, gone))).withdrawal, "done");
    });
  });

  it("deletes hourly pools after 2 days and hourly Editions after 7, keeping dated Editions", async () => {
    await deliver(dependencies(buildTime));
    const poolHour = hourPath(poolId, "2027-01-10T05");

    const third = await deliver(dependencies(buildTime + 2 * day + hour));
    assert.equal(third.removed, 1);
    assert.equal(await storage.get(poolHour), null);
    assert.ok(await storage.get(hourly));

    const eighth = await deliver(dependencies(buildTime + 7 * day + hour));
    assert.equal(eighth.removed, 2);
    assert.equal(await storage.get(hourly), null);
    assert.ok(await storage.get(dated));
    const [row] = await database.db.select().from(edition).where(eq(edition.path, hourly));
    assert.deepEqual(row?.removedAt, new Date(buildTime + 7 * day + hour));

    assert.equal((await deliver(dependencies(buildTime + 7 * day + 2 * hour))).removed, 0);
  });

  it("fails the run last of all when deleting expired files fails", async () => {
    await deliver(dependencies(buildTime));
    const stuck: EditionStorage = {
      ...refusing(/^$/),
      remove: async () => {
        throw new Error("storage refused to delete");
      },
    };
    const report = await deliver(dependencies(buildTime + 3 * day, { storage: stuck }));

    assert.equal(report.published.length, 1);
    assert.equal(report.removed, "failed");
    assert.match(logged.join("\n"), /Deleting expired hourly files failed/);
    assert.equal(
      (await database.db.select().from(edition).where(eq(edition.paperId, poolId))).filter((row) => row.removedAt)
        .length,
      0,
    );
  });

  describe("with a source that allows its whole stories (spec 014)", () => {
    const licence = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" };
    const fullText: FullText = {
      blocks: [{ kind: "paragraph", runs: [{ text: "Six councils will share the cost." }] }],
      picturesLeftOut: false,
      licence,
    };
    const editionTexts = hourTextsPath("harbour-gazette", "2027-01-10T05");
    const poolTexts = hourTextsPath(poolId, "2027-01-10T05");

    async function textsAt(path: string) {
      const json = await storage.get(path);
      if (json === null) {
        return null;
      }
      const parsed = parseFullTexts(JSON.parse(json));
      assert.ok(parsed.ok);
      return parsed.texts.texts;
    }

    async function textsPathIn(path: string): Promise<unknown> {
      return (JSON.parse((await storage.get(path)) as string) as { textsPath: unknown }).textsPath;
    }

    async function setLicenceMode(licenceMode: LicenceMode): Promise<void> {
      await database.db.update(source).set({ licenceMode });
    }

    beforeEach(async () => {
      await setLicenceMode("feed_full_text");
      await database.db.update(article).set({ fullText });
    });

    it("publishes the texts of the Edition and the pool, which say where they are", async () => {
      const report = await deliver(dependencies(buildTime));

      assert.deepEqual(report.textsFailed, []);
      const [stored] = await database.db.select({ id: article.id }).from(article);
      const texts = { [String(stored?.id)]: fullText };
      assert.deepEqual(await textsAt(editionTexts), texts);
      assert.deepEqual(await textsAt(poolTexts), texts);
      assert.equal(await textsPathIn(hourly), editionTexts);
      assert.equal(await textsPathIn(latest), editionTexts);
      assert.equal(await textsPathIn(latestPath(poolId)), poolTexts);
      assert.equal(await storage.cacheControl(editionTexts), "public, max-age=3600");
    });

    it("publishes no texts when no story has one, or its source allows links only", async () => {
      await database.db.update(article).set({ fullText: null });
      await deliver(dependencies(buildTime));
      assert.equal(await textsPathIn(hourly), null);
      assert.equal(await storage.get(editionTexts), null);

      await database.db.update(article).set({ fullText });
      await setLicenceMode("link_only");
      await deliver(dependencies(buildTime + hour));
      assert.equal(await storage.get(hourTextsPath(poolId, "2027-01-10T06")), null);
    });

    it("publishes the Edition without its texts when they can't be stored, and fails the run", async () => {
      const report = await deliver(dependencies(buildTime, { storage: refusing(/full-texts\//) }));

      assert.deepEqual(report.textsFailed, ["harbour-gazette", poolId]);
      assert.deepEqual(report.published, [{ paperId: "harbour-gazette", storyCount: 1 }]);
      assert.equal(await textsPathIn(hourly), null);
      assert.match(logged.join("\n"), /Publishing the full texts of harbour-gazette for 2027-01-10T05Z failed/);
    });

    it("deletes every published text once a source no longer allows them, and goes on with the others", async () => {
      await deliver(dependencies(buildTime));
      assert.equal(await storage.get(fullTextSourcesPath), '["harbour"]\n');

      await setLicenceMode("link_only");
      const failed = await deliver(
        dependencies(buildTime, {
          storage: { ...storage, remove: () => Promise.reject(new Error("storage refused")) },
        }),
      );
      assert.deepEqual(failed.textsFailed, ["withdrawal"]);
      assert.notEqual(await storage.get(editionTexts), null);

      const report = await deliver(dependencies(buildTime));
      assert.deepEqual(report.textsFailed, []);
      assert.equal(await storage.get(editionTexts), null);
      assert.equal(await storage.get(poolTexts), null);
      assert.notEqual(await storage.get(hourly), null);
      assert.equal(await storage.get(fullTextSourcesPath), "[]\n");
    });

    it("withdraws and expires the texts of an hour whose Edition and pool could not be stored", async () => {
      const stranded = async (): Promise<void> => {
        await deliver(dependencies(buildTime, { storage: refusing(/hours\//) }));
        assert.notEqual(await storage.get(editionTexts), null);
        assert.notEqual(await storage.get(poolTexts), null);
      };
      await stranded();
      await setLicenceMode("link_only");
      await deliver(dependencies(buildTime + hour));
      assert.equal(await storage.get(editionTexts), null);
      assert.equal(await storage.get(poolTexts), null);

      await setLicenceMode("feed_full_text");
      await stranded();
      await deliver(dependencies(buildTime + 8 * day));
      assert.equal(await storage.get(editionTexts), null);
      assert.equal(await storage.get(poolTexts), null);
    });

    it("deletes the texts with the Edition and the pool they belong to", async () => {
      await deliver(dependencies(buildTime));
      await deliver(dependencies(buildTime + 3 * day));
      assert.equal(await storage.get(poolTexts), null);
      assert.notEqual(await storage.get(editionTexts), null);
      await deliver(dependencies(buildTime + 8 * day));
      assert.equal(await storage.get(editionTexts), null);
    });
  });
});
