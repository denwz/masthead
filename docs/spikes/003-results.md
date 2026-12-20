# 003 — Edition build time (architecture risk 4)

Spec: [003-edition-assembly](../specs/003-edition-assembly.md) · Code: `packages/core` (`pnpm --filter @slowpaper/core bench`)
Status: **Risk 4 retired for assembly (13 Dec 2026).** One core builds 100,000 Editions in about 6.5 minutes on a laptop and 7.3 minutes on a GitHub runner, against a 30-minute window. Scheduling, storage, bundles and images come with the edition service and are not measured here.

## Answer

| Question | Answer |
|---|---|
| Cores needed for 100,000 Editions in 30 minutes | **1** (257 Editions a second on one laptop core, 229 on one runner core; the target needs 56 across all cores) |
| One Edition, p95 (target ≤ 50 ms) | **4.66 ms** on the laptop, **5.23 ms** on the runner |
| Clustering an hour of 2,000 articles into 48 hours of Stories (target ≤ 10 s) | **189 ms** on the laptop, **396 ms** on the runner |

## Benchmark

Seeded synthetic catalogue (seed 3): 2,000 sources, 50,000 articles over 48 hours plus 2,000 new ones in the next hour. Events are reported by 1 to 6 sources in overlapping words, and some words are common across the whole catalogue, so clustering merges real Stories (25,649 Stories, 13,311 of them from more than one source). Each Edition is for a different Paper of 15 sources and 5 Sections (budgets 6, 6, 5, 5, 4) with two section keywords, an exclude keyword and a muted source; its Stories come from the source index, and the time includes that lookup. The first 100 Editions warm up the JIT and are not counted; 1,000 are measured.

| Measurement | Laptop (Apple M2, 8 cores, 16 GB, Node 24.23.0) | GitHub runner (ubuntu-latest, AMD EPYC 9V74, Node 24.22.3) | Target | CI limit |
|---|---|---|---|---|
| Cluster 48 h of articles from empty (setup only) | 1,703 ms | 2,864 ms | | |
| Cluster 2,000 new articles into 48 h of Stories | 189 ms | 396 ms | ≤ 10,000 ms | 20,000 ms |
| Index Stories by source | 6 ms | 12 ms | | |
| One Edition, p50 | 3.92 ms | 4.27 ms | | |
| One Edition, p95 | 4.66 ms | 5.23 ms | ≤ 50 ms | 100 ms |
| Editions per second, one core | 257 | 229 | ≥ 56 in total | |
| Stories per Edition | 26.00 (every Section full) | 26.00 | | |

Both machines built the same catalogue (25,649 Stories), so the seed repeats across machines. The runner column is from the CI run on f31d1ee (PR #6). CI runs `pnpm --filter @slowpaper/core bench --check`, which exits 1 above the CI limit. Checked by running a copy with the limits set near zero: it exits 1 and names both measurements.

## Clustering quality

**Labelled fixture** (`packages/core/fixtures/ClusterFixture.ts`): 36 made-up articles about 13 events, with traps (two Kelmouth harbour stories, Northwind Airways' strike and its profits, two central banks, an earthquake and floods in the same region). How an article joins a Story was chosen on it:

| Join rule | False pairs | Same-event pairs found |
|---|---|---|
| Any member at Jaccard ≥ 0.4 (single linkage) | 12 | 100% |
| Average of members ≥ 0.4 | 0 (4 at 0.35) | 100% |
| **First article ≥ 0.4 (built)** | **0 (0 at 0.35)** | **100%** |

The fixture was written by us and every same-event pair in it scores at least 0.40, so the recall here flatters the rule; the real-data check below is the stricter test.

**Real articles**, the 832 from the spec 002 run (read-only, local database):

| | Stories | With more than one article | False merges |
|---|---|---|---|
| First-article rule | 779 | 49 | 6, all within one source and all from template wording: FCDO travel advice for different countries, EU Council media advisories, two days of Astronomy Picture of the Day, NASA teaching pages |
| **Plus: words only join articles from different sources (built)** | **787** | **43** | **0** |

All 43 merges are the same piece on a publisher's sister feeds (The Conversation's editions, GOV.UK News and FCDO, Global Voices). Assembly keeps one copy of each and counts it as one source. The permitted catalogue has almost no two independent publishers covering one event, so recall for differently worded coverage is not yet measured on real articles; check it again when the Starter Papers are defined from the spec 002 results.

## Limits of this result

- The catalogue's words are made up, so clustering cost and recall on real articles may differ; the CI limit catches a large change in cost.
- An Edition's cost grows with the Stories its sources cover. Here a Paper's 15 sources cover about 375 articles in 48 hours; a Paper of prolific sources costs more, but the 10× margin on p95 leaves room.
- One process, one core. The edition service decides how builds are spread and adds storage, bundles and images.
