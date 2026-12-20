import { cpus } from "node:os";
import { performance } from "node:perf_hooks";

import { assembleEdition } from "../src/Assemble.ts";
import { clusterArticles } from "../src/Clustering.ts";
import { indexStoriesBySource, storiesForPaper } from "../src/StoryIndex.ts";
import { articlesFor, generator, paperFor } from "./Catalogue.ts";

/**
 * The edition build benchmark (spec 003, item 11). Targets come from decision 4: 100,000 Editions in a
 * 30-minute window. `--check` fails at twice the target, to catch an accidental quadratic in CI.
 */
const target = { editionP95Ms: 50, clusterHourMs: 10_000, editions: 100_000, windowSeconds: 30 * 60 };
const limit = { editionP95Ms: 2 * target.editionP95Ms, clusterHourMs: 2 * target.clusterHourMs };

const seed = 3;
const hour = 60 * 60 * 1000;
const start = Date.UTC(2027, 2, 1, 0, 0);
const sourceCount = 2_000;
const papers = 1_000;
const warmUp = 100;

function timed<T>(run: () => T): { value: T; ms: number } {
  const began = performance.now();
  const value = run();
  return { value, ms: performance.now() - began };
}

function percentile(sorted: readonly number[], fraction: number): number {
  return sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)] as number;
}

const whole = (value: number): string => Math.round(value).toLocaleString("en-GB");
const decimal = (value: number): string => value.toFixed(2);

const gen = generator(seed);
const sourceIds = Array.from({ length: sourceCount }, (_, index) => `source-${index}`);
const recent = articlesFor(gen, sourceIds, { start, hours: 48, articles: 50_000, idPrefix: "r" });
const newHour = articlesFor(gen, sourceIds, { start: start + 47 * hour, hours: 2, articles: 2_000, idPrefix: "n" }).map(
  (article) => ({ ...article, firstSeenAt: Math.max(article.firstSeenAt, start + 48 * hour) }),
);

const fromEmpty = timed(() => clusterArticles(recent, []));
const oneHour = timed(() => clusterArticles(newHour, fromEmpty.value));
const stories = oneHour.value;
const index = timed(() => indexStoriesBySource(stories));

const cutoff = start + 49 * hour;
const paperList = Array.from({ length: papers + warmUp }, (_, position) => paperFor(gen, sourceIds, position));
const durations: number[] = [];
let storyTotal = 0;
paperList.forEach((paper, position) => {
  const edition = timed(() => assembleEdition(paper, storiesForPaper(index.value, paper), null, cutoff));
  if (position >= warmUp) {
    durations.push(edition.ms);
    storyTotal += edition.value.storyCount;
  }
});
durations.sort((a, b) => a - b);

const p50 = percentile(durations, 0.5);
const p95 = percentile(durations, 0.95);
const totalSeconds = durations.reduce((sum, ms) => sum + ms, 0) / 1000;
const perSecond = durations.length / totalSeconds;
const cores = Math.ceil(target.editions / (perSecond * target.windowSeconds));
const multiSource = stories.filter((story) => new Set(story.articles.map((article) => article.sourceId)).size > 1);

const lines = [
  `Slowpaper edition benchmark: seed ${seed}, Node ${process.version}, ${cpus()[0]?.model ?? "unknown CPU"}`,
  `Catalogue: ${whole(sourceCount)} sources, ${whole(recent.length)} articles in 48 h + ${whole(newHour.length)} new, ${whole(stories.length)} Stories (${whole(multiSource.length)} from more than one source)`,
  "",
  "| Measurement | Result | Target | CI limit |",
  "| --- | --- | --- | --- |",
  `| Cluster 48 h of articles from empty (setup) | ${whole(fromEmpty.ms)} ms | | |`,
  `| Cluster 2,000 new articles into 48 h of Stories | ${whole(oneHour.ms)} ms | ≤ ${whole(target.clusterHourMs)} ms | ${whole(limit.clusterHourMs)} ms |`,
  `| Index Stories by source | ${whole(index.ms)} ms | | |`,
  `| One Edition (15 sources, 5 Sections), p50 | ${decimal(p50)} ms | | |`,
  `| One Edition, p95 | ${decimal(p95)} ms | ≤ ${target.editionP95Ms} ms | ${limit.editionP95Ms} ms |`,
  `| Editions per second, one core | ${whole(perSecond)} | ≥ 56 across all cores | |`,
  `| Mean stories per Edition | ${decimal(storyTotal / durations.length)} | | |`,
  "",
  `Cores needed for ${whole(target.editions)} Editions in 30 minutes: ${cores}`,
];
console.log(lines.join("\n"));

if (process.argv.includes("--check")) {
  const failures = [
    oneHour.ms > limit.clusterHourMs ? `clustering took ${whole(oneHour.ms)} ms` : null,
    p95 > limit.editionP95Ms ? `Edition p95 was ${decimal(p95)} ms` : null,
  ].filter((failure) => failure !== null);
  if (failures.length > 0) {
    console.error(`Benchmark over twice the target: ${failures.join("; ")}`);
    process.exitCode = 1;
  }
}
