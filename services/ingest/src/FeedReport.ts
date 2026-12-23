import { editionHour, hourStart, onTimeMs, poolPaperId, starterPapers as deliveredPapers } from "@slowpaper/core";
import { article, edition, fetchLog, source, type Database } from "@slowpaper/db";
import { desc, gte, isNotNull, and } from "drizzle-orm";

import { starterPapers, type StarterPaper } from "./Catalogue.ts";
import type { HostQueue } from "./HostQueue.ts";
import type { ImageProbe } from "./ImageProbe.ts";
import {
  assessPaper,
  assessSource,
  dayOf,
  thresholds,
  type ArticleFacts,
  type PaperQuality,
  type SourceQuality,
} from "./Quality.ts";

/** Image widths read per source when the feed does not give them. */
export const imageSamplesPerSource = 5;

const hourMs = 60 * 60 * 1000;

export type ReportWindow = {
  days: string[];
  /** False when no day was fully covered by passes, so the report uses every day with data. */
  complete: boolean;
  hoursWithPass: number;
  hoursInWindow: number;
};

export type SourceReport = {
  id: string;
  publisher: string;
  papers: StarterPaper[];
  status: string;
  quality: SourceQuality;
  imagesSampled: number;
  imagesUnread: number;
  /** Share of sampled images at least the minimum width; null when none could be read. */
  sampledImagePassRate: number | null;
  articles: ArticleFacts[];
};

/** How many of the week's hours each Paper, and the pool, had its hourly Edition on time (spec 010, item 9). */
export type DeliveryShare = { paperId: string; onTimeHours: number };

export type OnTimeReport = {
  /** The first hour counted: a week before the current hour, or the first hourly Edition if later. */
  from: string | null;
  hours: number;
  shares: DeliveryShare[];
};

export type FeedReport = {
  window: ReportWindow;
  sources: SourceReport[];
  papers: PaperQuality[];
  onTime: OnTimeReport;
};

/** The target share of on-time hours (product spec §7). */
export const onTimeTarget = 0.99;

/**
 * The share of the week's whole hours whose Editions were on time, per delivered Paper and for the pool. An
 * hour with no Edition counts as late, so the share starts from the first hourly Edition.
 */
async function onTimeShares(db: Database, now: number): Promise<OnTimeReport> {
  const end = hourStart(editionHour(now));
  const weekStart = end - 7 * 24 * hourMs;
  const rows = (
    await db
      .select({ paperId: edition.paperId, hour: edition.hour, publishedAt: edition.publishedAt })
      .from(edition)
      .where(and(isNotNull(edition.hour), gte(edition.cutoff, new Date(weekStart))))
  )
    .flatMap((row) => (row.hour === null ? [] : [{ ...row, start: hourStart(row.hour) }]))
    .filter((row) => row.start >= weekStart && row.start < end);
  if (rows.length === 0) {
    return { from: null, hours: 0, shares: [] };
  }
  const first = Math.min(...rows.map((row) => row.start));
  return {
    from: editionHour(first),
    hours: Math.round((end - first) / hourMs),
    shares: [...deliveredPapers.map((paper) => paper.id), poolPaperId].map((paperId) => ({
      paperId,
      onTimeHours: rows.filter((row) => row.paperId === paperId && row.publishedAt.getTime() - row.start <= onTimeMs)
        .length,
    })),
  };
}

function utcDays(from: Date, to: Date): string[] {
  const days: string[] = [];
  for (let day = new Date(`${dayOf(from)}T00:00:00Z`); day <= to; day = new Date(day.getTime() + 24 * hourMs)) {
    days.push(dayOf(day));
  }
  return days;
}

/**
 * The UTC days the measurement covers in full: passes began before the day and ran into its last
 * hour. The day of the very first pass never counts, because that pass picks up every item already
 * in the feeds, which would inflate new articles and delays. A local run of a pass or two covers no
 * full day; then every day with data is used and the window is marked incomplete.
 */
export function reportWindow(passStarts: Date[]): ReportWindow {
  if (passStarts.length === 0) {
    return { days: [], complete: false, hoursWithPass: 0, hoursInWindow: 0 };
  }
  const times = passStarts.map((start) => start.getTime());
  const first = new Date(Math.min(...times));
  const last = new Date(Math.max(...times));
  const full = utcDays(first, last).filter((day) => {
    const start = Date.parse(`${day}T00:00:00Z`);
    return first.getTime() < start && last.getTime() >= start + 23 * hourMs;
  });
  const days = full.length > 0 ? full : utcDays(first, last);
  const windowStart = Date.parse(`${days[0]}T00:00:00Z`);
  const windowEnd = Date.parse(`${days.at(-1)}T00:00:00Z`) + 24 * hourMs;
  const hours = new Set(
    times.filter((time) => time >= windowStart && time < windowEnd).map((time) => Math.floor(time / hourMs)),
  );
  return {
    days,
    complete: full.length > 0,
    hoursWithPass: hours.size,
    hoursInWindow: full.length > 0 ? days.length * 24 : hours.size,
  };
}

async function sampledPassRate(
  candidates: ArticleFacts[],
  queue: HostQueue,
  probe: ImageProbe,
): Promise<{ rate: number | null; sampled: number; unread: number }> {
  const urls = [
    ...new Set(
      candidates
        .filter((item) => item.imageWidth === null && item.imageUrl?.startsWith("https://") === true)
        .map((item) => item.imageUrl ?? ""),
    ),
  ].slice(0, imageSamplesPerSource);
  const widths = await Promise.all(urls.map((url) => queue.run(new URL(url).host, () => probe(url))));
  const read = widths.filter((width): width is number => width !== null);
  return {
    rate: read.length === 0 ? null : read.filter((width) => width >= thresholds.imageMinWidth).length / read.length,
    sampled: urls.length,
    unread: urls.length - read.length,
  };
}

/** Gathers the measurement week from the database and scores every source and Starter Paper. */
export async function buildFeedReport({
  db,
  queue,
  probe,
  now = Date.now(),
}: {
  db: Database;
  queue: HostQueue;
  probe: ImageProbe;
  now?: number;
}): Promise<FeedReport> {
  const fetches = await db
    .select({ sourceId: fetchLog.sourceId, startedAt: fetchLog.startedAt, outcome: fetchLog.outcome })
    .from(fetchLog);
  const window = reportWindow(fetches.map((fetch) => fetch.startedAt));
  const inWindow = new Set(window.days);
  const sources = await db.select().from(source).orderBy(source.id);
  const articles = (await db.select().from(article).orderBy(desc(article.firstSeenAt))).filter((item) =>
    inWindow.has(dayOf(item.firstSeenAt)),
  );

  const reports = await Promise.all(
    sources.map(async (row): Promise<SourceReport> => {
      const own = articles.filter((item) => item.sourceId === row.id);
      const sample = await sampledPassRate(own, queue, probe);
      return {
        id: row.id,
        publisher: row.publisher,
        papers: row.papers.filter((paper): paper is StarterPaper =>
          (starterPapers as readonly string[]).includes(paper),
        ),
        status: row.status,
        quality: assessSource({
          fetches: fetches.filter((fetch) => fetch.sourceId === row.id && inWindow.has(dayOf(fetch.startedAt))),
          articles: own,
          days: window.days,
          sampledImagePassRate: sample.rate,
        }),
        imagesSampled: sample.sampled,
        imagesUnread: sample.unread,
        sampledImagePassRate: sample.rate,
        articles: own,
      };
    }),
  );

  const rates = new Map(reports.map((report) => [report.id, report.sampledImagePassRate]));
  return {
    window,
    sources: reports,
    papers: starterPapers.map((paper) => assessPaper(paper, reports, window.days, rates)),
    onTime: await onTimeShares(db, now),
  };
}

const paperNames: Record<StarterPaper, string> = {
  "morning-brief": "Morning Brief",
  "technology-ledger": "Technology Ledger",
  "world-desk": "World Desk",
  "sports-pages": "Sports Pages",
  "culture-review": "Culture Review",
};

function renderOnTime({ from, hours, shares }: OnTimeReport): string {
  if (from === null) {
    return "No hourly Editions have been published in the last week.";
  }
  const rows = shares.map(({ paperId, onTimeHours }) => {
    const share = onTimeHours / hours;
    return [
      paperId === poolPaperId ? "Story pool" : paperNames[paperId as StarterPaper],
      `${onTimeHours} of ${hours}`,
      percent(share),
      share >= onTimeTarget ? "on target" : "below 99%",
    ];
  });
  return [
    `Hours from ${from}Z to the current hour, with an Edition published within 30 minutes of the top of the hour.`,
    "",
    table(["Paper", "Hours on time", "Share", "Against 99%"], rows),
  ].join("\n");
}

function percent(value: number | null): string {
  return value === null ? "–" : `${Math.round(value * 100)}%`;
}

function delay(minutes: number | null): string {
  if (minutes === null) {
    return "–";
  }
  return minutes < 90 ? `${Math.round(minutes)} min` : `${(minutes / 60).toFixed(1)} h`;
}

function sourceVerdict(report: SourceReport): string {
  if (report.status !== "active") {
    return `${report.status}; ${report.quality.reasons.join(", ") || "no problems in the window"}`;
  }
  if (report.quality.usable) {
    return "usable";
  }
  if (report.quality.usableTextOnly) {
    return "text-only: counts in the Morning Brief only";
  }
  return `not usable: ${report.quality.reasons.join(", ")}`;
}

function table(header: string[], rows: string[][]): string {
  const line = (cells: string[]): string => `| ${cells.map((cell) => cell.replaceAll("|", "\\|")).join(" | ")} |`;
  return [line(header), line(header.map(() => "---")), ...rows.map(line)].join("\n");
}

export function renderFeedReport(report: FeedReport): string {
  const { window } = report;
  if (window.days.length === 0) {
    return "# Feed-quality report\n\nNo passes have run yet, so there is nothing to report.\n";
  }
  const span = `${window.days[0]} to ${window.days.at(-1)}`;
  const coverage = window.complete
    ? `${window.days.length} full ${window.days.length === 1 ? "day" : "days"}, ${span} (UTC). Passes ran in ${window.hoursWithPass} of ${window.hoursInWindow} hours.`
    : `No full day is covered yet, so these figures use every day with data, ${span} (UTC), from passes in ${window.hoursWithPass} ${window.hoursWithPass === 1 ? "hour" : "hours"}. They are not a measurement week.`;

  const papers = table(
    ["Paper", "Usable sources", "Stories a day (median)", "With a usable image", "Verdict"],
    report.papers.map((paper) => [
      paperNames[paper.paper],
      String(paper.usableSources.length),
      String(paper.medianStoriesPerDay),
      percent(paper.imageShare),
      paper.usable ? "usable" : `not usable: ${paper.reasons.join(", ")}`,
    ]),
  );
  const sources = table(
    [
      "Source",
      "Papers",
      "Articles",
      "Fetches that worked",
      "New a day (median)",
      "Delay (median)",
      "Usable excerpts",
      "Bylines",
      "Usable images",
      "Garbled characters",
      "Verdict",
    ],
    report.sources.map((entry) => [
      `${entry.publisher} (${entry.id})`,
      entry.papers.map((paper) => paperNames[paper]).join(", "),
      String(entry.quality.articles),
      percent(entry.quality.fetchSuccessRate),
      String(entry.quality.medianNewPerDay),
      delay(entry.quality.medianDelayMinutes),
      percent(entry.quality.excerptShare),
      percent(entry.quality.bylineShare),
      entry.imagesSampled === 0
        ? percent(entry.quality.imageShare)
        : `${percent(entry.quality.imageShare)} (${entry.imagesSampled - entry.imagesUnread} of ${entry.imagesSampled} sampled)`,
      String(entry.quality.replacementCharacters),
      sourceVerdict(entry),
    ]),
  );

  return [
    "# Feed-quality report",
    "",
    coverage,
    "",
    "## Starter Papers",
    "",
    papers,
    "",
    "## Sources",
    "",
    sources,
    "",
    "## Delivery",
    "",
    renderOnTime(report.onTime),
    "",
  ].join("\n");
}
