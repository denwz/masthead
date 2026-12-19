import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";

import { parseEditionBundle } from "@masthead/core";
import { article, edition, openDatabase, type OpenDatabase, source } from "@masthead/db";

import { deliver, type DeliveryDependencies } from "./Deliver.ts";
import { folderStorage, type FolderStorage } from "./FolderStorage.ts";
import { mastheadDaily } from "./Paper.ts";
import { datedPath, type EditionStorage, latestPath } from "./Storage.ts";

const minute = 60 * 1000;
const hour = 60 * minute;
/** 05:30 in London on 10 January 2027, when today's Edition falls due. */
const buildTime = Date.UTC(2027, 0, 10, 5, 30);
const dated = datedPath("masthead-daily", "2027-01-10");
const latest = latestPath("masthead-daily");

describe("deliver", () => {
  let database: OpenDatabase;
  let root: string;
  let storage: FolderStorage;
  let logged: string[];

  function dependencies(now: number, overrides: Partial<DeliveryDependencies> = {}): DeliveryDependencies {
    return {
      db: database.db,
      storage,
      papers: [mastheadDaily],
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
    root = await mkdtemp(join(tmpdir(), "masthead-deliver-"));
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
    assert.deepEqual(report, { published: [], failed: [], late: [], publishedLate: [] });
    assert.equal(await storage.get(latest), null);
  });

  it("publishes today's Edition at the build time, dated and as the latest, with their Cache-Control", async () => {
    const report = await deliver(dependencies(buildTime));

    assert.deepEqual(report.published, [{ paperId: "masthead-daily", date: "2027-01-10", storyCount: 1 }]);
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
        paperId: "masthead-daily",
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
    assert.deepEqual(report.publishedLate, [{ paperId: "masthead-daily", date: "2027-01-10", minutesLate: 22 }]);

    const next = await deliver(dependencies(buildTime + 97 * minute));
    assert.deepEqual(next, { published: [], failed: [], late: [], publishedLate: [] });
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

    assert.deepEqual(report, { published: [], failed: [], late: [], publishedLate: [] });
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
    assert.deepEqual(report.failed, [{ paperId: "masthead-daily", date: "2027-01-10" }]);
    assert.match(logged.join("\n"), /Building The Masthead Daily for 2027-01-10 failed/);
    assert.equal(await storage.get(latest), null);
  });

  it("builds without the previous Edition when storage has lost it or it is unusable, and says so", async () => {
    await deliver(dependencies(buildTime));
    await rm(join(root, dated));
    await deliver(dependencies(buildTime + 24 * hour));
    assert.match(logged[0] ?? "", /previous Edition of masthead-daily is missing/);

    await storage.put(datedPath("masthead-daily", "2027-01-11"), "{}", { cacheControl: "x", overwrite: true });
    await deliver(dependencies(buildTime + 48 * hour));
    assert.match(logged[1] ?? "", /previous Edition of masthead-daily at .* is unusable/);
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
    assert.deepEqual(before.failed, [{ paperId: "masthead-daily", date: "2027-01-10" }]);
    assert.deepEqual(before.late, []);

    const after = await deliver(dependencies(buildTime + hour, { storage: broken }));
    assert.deepEqual(after.late, [{ paperId: "masthead-daily", date: "2027-01-10" }]);
  });
});
