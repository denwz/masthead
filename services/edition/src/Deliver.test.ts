import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";

import { parseEditionBundle, parseShelf, parseStoryPool, type StarterPaper, starterPapers } from "@slowpaper/core";
import { article, edition, openDatabase, type OpenDatabase, source } from "@slowpaper/db";

import { deliver, type DeliveryDependencies } from "./Deliver.ts";
import { folderStorage, type FolderStorage } from "./FolderStorage.ts";
import { datedPath, type EditionStorage, latestPath, poolId, shelfPath } from "./Storage.ts";

const minute = 60 * 1000;
const hour = 60 * minute;
/** 05:30 in London on 10 January 2027, when today's Edition falls due. */
const buildTime = Date.UTC(2027, 0, 10, 5, 30);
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
      clock: () => now,
      log: (message) => logged.push(message),
      note: () => undefined,
      ...overrides,
    };
  }

  async function readLatest(): Promise<string> {
    return (await storage.get(latest)) as string;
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

  it("builds nothing before the build time", async () => {
    const report = await deliver(dependencies(buildTime - minute));
    assert.deepEqual(report, {
      published: [],
      failed: [],
      late: [],
      publishedLate: [],
      shelf: "written",
      pool: "notDue",
    });
    assert.equal(await storage.get(latest), null);
  });

  it("publishes today's Edition at the build time, dated and as the latest, with their Cache-Control", async () => {
    const report = await deliver(dependencies(buildTime));

    assert.deepEqual(report.published, [{ paperId: "harbour-gazette", date: "2027-01-10", storyCount: 1 }]);
    const parsed = parseEditionBundle(JSON.parse(await readLatest()));
    assert.equal(parsed.ok, true);
    assert.equal(await storage.get(dated), await readLatest());
    assert.equal(await storage.cacheControl(dated), "public, max-age=31536000, immutable");
    assert.equal(await storage.cacheControl(latest), "public, max-age=60");
    const [row] = await database.db.select().from(edition);
    assert.deepEqual(
      { ...row, id: 0 },
      {
        id: 0,
        paperId: "harbour-gazette",
        date: "2027-01-10",
        cutoff: new Date(buildTime),
        builtAt: new Date(buildTime),
        publishedAt: new Date(buildTime),
        path: dated,
      },
    );
  });

  it("catches up after a skipped run", async () => {
    const report = await deliver(dependencies(buildTime + 40 * minute));
    assert.equal(report.published.length, 1);
    assert.deepEqual(report.late, []);
    assert.deepEqual(report.publishedLate, []);
  });

  it("publishes an Edition that missed its delivery time, reports it late in that run, and only that run", async () => {
    // 06:52 in London, 22 minutes after delivery, as on 19 December 2026.
    const report = await deliver(dependencies(buildTime + 82 * minute));
    assert.equal(report.published.length, 1);
    assert.deepEqual(report.late, []);
    assert.deepEqual(report.publishedLate, [{ paperId: "harbour-gazette", date: "2027-01-10", minutesLate: 22 }]);

    const next = await deliver(dependencies(buildTime + 97 * minute));
    assert.deepEqual(next, {
      published: [],
      failed: [],
      late: [],
      publishedLate: [],
      shelf: "unchanged",
      pool: "unchanged",
    });
  });

  it("never rebuilds or overwrites a published Edition", async () => {
    await deliver(dependencies(buildTime));
    const bytes = await storage.get(dated);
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

    const report = await deliver(dependencies(buildTime + 20 * minute));

    assert.deepEqual(report, {
      published: [],
      failed: [],
      late: [],
      publishedLate: [],
      shelf: "unchanged",
      pool: "unchanged",
    });
    assert.equal(await storage.get(dated), bytes);
    assert.equal(await readLatest(), bytes);
    assert.deepEqual(await database.db.select().from(edition), rows);
  });

  it("builds the next day's Edition from the previous one's cutoff", async () => {
    await deliver(dependencies(buildTime));
    const report = await deliver(dependencies(buildTime + 24 * hour));
    assert.deepEqual(
      report.published.map((entry) => entry.date),
      ["2027-01-11"],
    );
    const parsed = parseEditionBundle(JSON.parse(await readLatest()));
    assert.ok(parsed.ok);
    assert.equal(parsed.bundle.edition.windowStart, buildTime);
    assert.equal(parsed.bundle.edition.storyCount, 0);
  });

  it("publishes an Edition a stopped run left in storage as it is", async () => {
    await deliver(dependencies(buildTime));
    const bytes = await storage.get(dated);
    await database.db.delete(edition);
    await storage.put(latest, "yesterday", { cacheControl: "public, max-age=60", overwrite: true });

    const report = await deliver(dependencies(buildTime + 5 * minute));

    assert.equal(report.published.length, 1);
    assert.equal(await storage.get(dated), bytes);
    assert.equal(await readLatest(), bytes);
    const [row] = await database.db.select().from(edition);
    assert.deepEqual(row?.cutoff, new Date(buildTime));
    assert.deepEqual(row?.builtAt, new Date(buildTime + 5 * minute));
  });

  it("fails a build rather than publish an unusable stored Edition", async () => {
    await storage.put(dated, '{"version":99}', { cacheControl: "x", overwrite: false });
    const report = await deliver(dependencies(buildTime));
    assert.deepEqual(report.failed, [{ paperId: "harbour-gazette", date: "2027-01-10" }]);
    assert.match(logged.join("\n"), /Building The Harbour Gazette for 2027-01-10 failed/);
    assert.equal(await storage.get(latest), null);
  });

  it("builds without the previous Edition when storage has lost it or it is unusable, and says so", async () => {
    await deliver(dependencies(buildTime));
    await rm(join(root, dated));
    await deliver(dependencies(buildTime + 24 * hour));
    assert.match(logged[0] ?? "", /previous Edition of harbour-gazette is missing/);

    await storage.put(datedPath("harbour-gazette", "2027-01-11"), "{}", { cacheControl: "x", overwrite: true });
    await deliver(dependencies(buildTime + 48 * hour));
    assert.match(logged[1] ?? "", /previous Edition of harbour-gazette at .* is unusable/);
    assert.equal((await database.db.select().from(edition)).length, 3);
  });

  it("reports a failed build, and a late Edition once the delivery time passes", async () => {
    const broken: EditionStorage = {
      description: "a broken store",
      put: async () => {
        throw new Error("storage is down");
      },
      get: async () => null,
    };

    const before = await deliver(dependencies(buildTime, { storage: broken }));
    assert.deepEqual(before.failed, [{ paperId: "harbour-gazette", date: "2027-01-10" }]);
    assert.deepEqual(before.late, []);

    const after = await deliver(dependencies(buildTime + hour, { storage: broken }));
    assert.deepEqual(after.late, [{ paperId: "harbour-gazette", date: "2027-01-10" }]);
  });

  async function readShelf() {
    const parsed = parseShelf(JSON.parse((await storage.get(shelfPath)) as string));
    assert.ok(parsed.ok);
    return parsed.shelf;
  }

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
    const failing: EditionStorage = {
      description: "a store that refuses one Paper",
      put: async (path, body, options) => {
        if (path.includes("quiet-quarterly")) {
          throw new Error("storage refused it");
        }
        return storage.put(path, body, options);
      },
      get: (path) => storage.get(path),
    };
    const report = await deliver(
      dependencies(buildTime, { storage: failing, papers: [quietQuarterly, harbourGazette] }),
    );

    assert.deepEqual(report.failed, [{ paperId: "quiet-quarterly", date: "2027-01-10" }]);
    assert.deepEqual(
      report.published.map((entry) => entry.paperId),
      ["harbour-gazette"],
    );
    assert.match(logged.join("\n"), /Building The Quiet Quarterly for 2027-01-10 failed/);
  });

  it("writes the shelf: every Paper in order, each lead the lead of its latest Edition", async () => {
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

    const report = await deliver(dependencies(buildTime + 24 * hour));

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
    const noShelf: EditionStorage = {
      description: "a store that refuses the shelf",
      put: async (path, body, options) => {
        if (path === shelfPath) {
          throw new Error("storage refused the shelf");
        }
        return storage.put(path, body, options);
      },
      get: (path) => storage.get(path),
    };
    const report = await deliver(dependencies(buildTime, { storage: noShelf }));

    assert.equal(report.published.length, 1);
    assert.equal(report.shelf, "failed");
    assert.match(logged.join("\n"), /Writing the shelf failed/);
  });
  it("publishes today's story pool with the Editions, dated and as the latest, once a day", async () => {
    const report = await deliver(dependencies(buildTime));

    assert.equal(report.pool, "published");
    const latestPool = (await storage.get(latestPath(poolId))) as string;
    assert.equal(await storage.get(datedPath(poolId, "2027-01-10")), latestPool);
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
  });

  it("publishes a pool a stopped run left dated as it is, and replaces a latest pool without a date", async () => {
    const stored = '{"version":1,"date":"2027-01-10","cutoff":1,"sources":{},"stories":[]}\n';
    await storage.put(datedPath(poolId, "2027-01-10"), stored, { cacheControl: "x", overwrite: false });
    await storage.put(latestPath(poolId), "{}", { cacheControl: "x", overwrite: true });

    const report = await deliver(dependencies(buildTime));

    assert.equal(report.pool, "published");
    assert.equal(await storage.get(latestPath(poolId)), stored);
    assert.match(logged.join("\n"), /The latest story pool has no date/);
  });

  it("publishes no pool without a Paper to take the schedule from", async () => {
    assert.equal((await deliver(dependencies(buildTime, { papers: [] }))).pool, "notDue");
  });

  it("fails the pool, after publishing every Paper and the shelf, when it cannot be written", async () => {
    const noPool: EditionStorage = {
      description: "a store that refuses the pool",
      put: async (path, body, options) => {
        if (path.startsWith(`papers/${poolId}/`)) {
          throw new Error("storage refused the pool");
        }
        return storage.put(path, body, options);
      },
      get: (path) => storage.get(path),
    };
    const report = await deliver(dependencies(buildTime, { storage: noPool }));

    assert.equal(report.published.length, 1);
    assert.equal(report.shelf, "written");
    assert.equal(report.pool, "failed");
    assert.match(logged.join("\n"), /Publishing the story pool failed/);
  });
});
