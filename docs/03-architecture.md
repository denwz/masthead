# Technology architecture (v0.1, proposal)

Every choice below is a recommendation to confirm. Once confirmed, each major one gets an ADR in `docs/adr/`.

## 1. Shape of the system

```
                ┌──────────────────────── Client (one TypeScript codebase) ────────────────────────┐
                │  Expo app: iOS · iPadOS · Android · Web                                           │
                │  Local store (SQLite) holds editions offline · Design system · Reader view        │
                └───────────────▲───────────────────────────────────────────────┬──────────────────┘
                                │ edition bundles (JSON + images via CDN)        │ settings, feedback,
                                │                                               │ aggregate analytics
┌───────────────────────────────┴────────────┐                 ┌────────────────▼─────────────────┐
│ Edition service                            │                 │ API (auth, papers, rules,         │
│ - builds each reader's Edition at delivery │◄── settings ────│ sources, letters, sharing)        │
│ - deterministic, explainable scoring       │                 └────────────────┬─────────────────┘
│ - NO access to analytics/engagement data   │                                  │
└───────────────▲────────────────────────────┘                 ┌────────────────▼─────────────────┐
                │ stories/articles                             │ Analytics store (separate DB /    │
┌───────────────┴────────────────────────────┐                 │ schema, separate credentials)     │
│ Ingestion service                          │                 └──────────────────────────────────┘
│ - fetch RSS/Atom/APIs on schedule          │
│ - normalize, canonicalize, dedupe, cluster │
│ - topic tagging                            │
└────────────────────────────────────────────┘
```

The arrow that is **missing** matters most: the edition service has no route to engagement data. Enforced with separate database roles, and checked by a test in CI.

## 2. Client

| Concern | Choice | Why |
|---|---|---|
| Framework | **Expo (React Native, New Architecture)**, TypeScript strict | One codebase for iOS, iPad, Android and web. New Architecture is now always on (RN ≥ 0.82), which removes the old bridge bottleneck. Expo's build/OTA/update tooling is mature. |
| Navigation | Expo Router | File-based routes, deep links and web URLs for free (needed for shared clippings/papers). |
| Lists | FlashList | Recycling lists; editions stay at 60/120 fps. |
| Animation / gestures | Reanimated 4 + Gesture Handler | Native-thread animation for page settles and swipes. |
| Images | expo-image | Disk cache, blurhash placeholders, prefetch at delivery. |
| Local data | expo-sqlite + a thin repository layer | Editions are stored locally and read offline. Until Back Issues need more than one, the last Edition is a single JSON file (expo-file-system, `features/edition/SavedEdition.ts`, spec 004). |
| Server state | TanStack Query | Caching, retries, background refresh. |
| UI state | Zustand (small, explicit stores) | Minimal ceremony. |
| Typography | Licensed / open serif families (e.g. Newsreader, Source Serif 4, a display face for the masthead) | The newspaper identity rests on type. |
| Testing | Jest + React Native Testing Library for the app and `packages/ui`; Maestro for end-to-end flows on simulator | Maestro flows are readable YAML that agents can write and run. |
| Builds/releases | EAS Build + EAS Submit → TestFlight; EAS Update for JS-only fixes | |

**Decided in [ADR 0002](adr/0002-use-expo-react-native.md)**, on condition that the [M0 spike](specs/000-m0-performance-spike.md) passes. Fallback: native SwiftUI for iOS.

## 3. Backend

| Concern | Choice | Why |
|---|---|---|
| Database | **Postgres** (managed: Supabase) | Relational domain, full-text search, `pgvector` for clustering if needed. |
| Auth | Supabase Auth: anonymous users, Sign in with Apple, magic link | Anonymous-first meets the 5-second goal. |
| API | Typed HTTP API in TypeScript (Hono) + Postgres row-level security | Shared types with the client via `packages/core`. |
| Schema & migrations | Drizzle ORM + SQL migrations in repo | Reviewable, reversible. |
| Jobs | A Postgres-backed queue (e.g. pg-boss) run by worker processes | No extra infra; jobs are inspectable. |
| Ingestion | TypeScript workers: feed fetching with conditional GET (ETag/Last-Modified), per-host rate limits, `@mozilla/readability` only where licensing allows | Polite, cheap, reliable. |
| Dedup & clustering | URL canonicalization → SimHash on text → optional embedding similarity | Start simple, measure, then add. |
| Edition bundles | JSON per edition stored in object storage, served via CDN; images resized/proxied | Fast download, works offline. Decided in [ADR 0005](adr/0005-edition-delivery.md): built on GitHub Actions into Supabase Storage. Built every hour for every reader's morning, in one hourly run started by Supabase pg_cron ([ADR 0008](adr/0008-hourly-editions.md), [ADR 0007](adr/0007-dispatch-workflows-from-supabase.md)); the phone picks the hour. Images stay on publishers' hosts until ADR 0003 (spec 005). |
| Hosting | Supabase (DB/auth/storage) + Fly.io or Railway for workers/API | Keep it small; revisit at scale. |
| Observability | Sentry (client + server), structured logs, uptime checks on delivery | Delivery-on-time is our core SLO. |
| Product analytics | PostHog (self-host or EU cloud), aggregate, opt-out | Separate store, never read by edition builder. |
| Testing | Node's built-in test runner (`node --test`); PGlite for the database in tests, Postgres 17 in CI | Node 24 runs TypeScript directly, so backend packages need no build step or test framework. |

## 4. Shared domain package

`packages/core` holds the domain model and the **pure** edition-assembly logic (scoring, diversity, front-page selection, "why is this here" explanations). Pure functions, no I/O, exhaustively unit-tested. Used by the edition service, and also by the client to preview "what would my paper look like if I changed this rule" instantly.

## 5. Key data model (first cut)

```
reader(id, created_at, plan)
paper(id, reader_id, name, masthead_style, delivery_time, timezone, length)
section(id, paper_id, name, position, budget)
source(id, url, feed_url, kind, publisher, licence_mode)            -- shared catalogue
paper_source(paper_id, source_id, section_id?, trust_tier)
rule(id, paper_id, kind, value, scope)                             -- include/exclude/weight
article(id, source_id, canonical_url, title, standfirst, byline, image_url, published_at, simhash, topics[])
story(id, first_seen_at, title)                                    -- cluster
story_article(story_id, article_id)
edition(id, paper_id, date, kind, built_at, bundle_url)            -- immutable
edition_item(edition_id, section_id, position, story_id, article_id, reasons jsonb)
follow(reader_id, story_id)
clipping(id, reader_id, article_id, created_at, share_slug)
letter(id, reader_id?, body, rating?, app_version, device, screenshot_url?, created_at)
-- analytics lives in a different schema with its own role
```

`edition_item.reasons` stores the explanation ("Tech section · Trusted source · covered by 3 of your sources") so "Why is this here?" is exact and auditable.

## 6. Security and privacy

What can go wrong, what stops it and what is still open: [`SECURITY.md`](SECURITY.md).

- Row-level security on every reader-owned table.
- Secrets only in the platform's secret store; never in the repo.
- Minimal PII: anonymous by default; email only if the reader signs in.
- GDPR: export and delete my data from settings, from day one.

## 7. Risks to retire early (M0 spikes)

1. **Typography & scroll performance** in React Native on an older iPhone (decides Expo vs native).
2. **Feed quality**: how many good sources give usable excerpts and images.
3. **Licensing** for images and reader mode.
4. **Edition build time** for N readers within delivery windows. Measured in spec 003: [results](spikes/003-results.md).
