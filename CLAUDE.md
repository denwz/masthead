# Slowpaper

A calm, finite, daily newspaper the reader edits themselves. Mobile/tablet first (iOS → iPad → web → Android). Not a feed, not social.

## Tenets (tie-breakers, in order) — full text: docs/01-principles.md
1. The reader is the editor: selection uses only the reader's own rules. Never engagement, never monetization.
2. Finite over infinite: every surface has an end.
3. Calm by default: no ads in flow, no badges, notifications opt-in and ≤ 1/day.
4. Five seconds to the first story of a finished paper; making your own may take longer.
5. Speed is a feature: < 100 ms response, no dropped frames.
6. Typography is the interface: colour and drawings may give character, never compete with a headline.
7. The best read: reader mode where allowed, no ads or clutter, within the licence.
8. Respect the publisher: honour licences (a hard rule; the two exceptions, for sites suggested per country or subject and for a story the reader opens, are exactly what ADR 0010 and ADR 0011 allow), credit and link the source, never rewrite.
9. Private by design: analytics never reach the edition builder.

## Product name
The app was called Masthead until 20 Dec 2026 (docs/naming-ledger.md); the GitHub repository and the Supabase project still carry that name. A masthead is also the paper's nameplate, so the `Masthead` component and the `masthead` type roles keep their names.

## Domain words
Paper, Edition, Section, Source, Story, Article, Rule, Starter Paper, Clipping, Back Issues, Developing Story. Definitions: docs/02-product-spec.md §1. Use them in code and copy.

## Layout
- apps/reader — Expo app (Expo Router routes in app/, logic in features/)
- apps/site — the website's four static pages and their build script (spec 013); every word in content/ needs Deniz's approval
- packages/ui — design tokens and components (only source of colours/fonts/sizes)
- packages/config — shared TypeScript, ESLint and Prettier config
- packages/db — Drizzle schema and migrations (Postgres; PGlite in tests and local runs)
- packages/core — domain types and pure edition assembly: clustering, scoring, Sections, Front Page, reasons (spec 003); no I/O, enforced by lint
- services/ingest — feed fetching, normalisation and the feed-quality report (spec 002)
- services/edition — builds Edition bundles from ingested articles (spec 004) and delivers every Paper's Edition and the story pool for each hour to storage (specs 005 and 010); never imports analytics, enforced by lint
- Not created yet; each arrives with the first spec that needs it: services/api (backend)
- docs/ — vision, principles, spec, architecture, design, launch plan, adr/, specs/
- spikes/ — throwaway prototypes; never imported by apps/ or services/

## Commands
- `pnpm install` — Node 24 (`.nvmrc`) and pnpm 11
- `pnpm check` — typecheck, lint and test every package (Turborepo), and test the merge rules in scripts/auto-merge
- `pnpm reader:ios` / `pnpm reader:web` — run the reader on the iOS simulator / in a browser
- `pnpm budget` — iOS JS bundle must stay under 2.6 MiB (ADR 0002)
- `pnpm e2e` — Maestro flows in apps/reader/e2e, on a running simulator build; `pnpm e2e:served` runs e2e/served against `pnpm edition:serve` (spec 009)
- `pnpm ingest` / `pnpm feed-report` — one ingest pass / the feed-quality report; local PGlite unless `INGEST_DATABASE_URL` is set
- `pnpm edition --paper morning-brief` / `pnpm edition:serve` — build one Starter Paper's Edition bundle / serve Editions and the shelf at http://localhost:8090/papers/…; run the reader with `EXPO_PUBLIC_EDITIONS_URL=http://localhost:8090`, or without it to show the fixture shelf and Edition
- `pnpm edition:deliver [--at <time>]` — publish every Paper's Edition and the pool for the hour (spec 010); a local folder unless the Supabase storage variables are set (README, "Delivery")
- `pnpm site:build` / `pnpm site:preview [folder]` — write the website to apps/site/dist, refused while a text has a gap / show it at http://localhost:8091, with draft texts from a folder outside the repository
- `pnpm --filter @slowpaper/core bench` — edition build benchmark; `--check` fails at twice the target (CI runs it)
- Backend packages run TypeScript directly on Node 24 and test with `node --test`; the app and packages/ui use Jest

## How we work
- Read the feature spec in docs/specs/ before changing code. If code and spec disagree, stop and ask.
- Plan mode for anything touching > 3 files. Tests first for logic in packages/core.
- Finish with `/verify` and include evidence (test output, simulator screenshots light/dark, largest Dynamic Type).
- Conventional Commits; branch per spec (feat/NNN-name). Never push to main, never force-push. Never merge a pull request without Deniz's yes to it.
- The Automatic merge workflow merges pull requests when it is on; what is on `.github/always-wait.txt` waits for Deniz (docs/05 §5). Put always-wait changes in a pull request of their own.
- For a pull request that waits, Deniz's clear yes to it by name, in the project, is enough: an agent then squash-merges it, after everything in docs/05 §5, "Merging on Deniz's yes", is true. If it changed in substance after the yes, ask again.
- Add `needs-simulator` to a pull request with a visible change, a change to behaviour on a phone, or native code. Make the check yourself where there is a simulator; take the label off only when it passed, the evidence is in the pull request, and the newest commit still makes the change you checked.
- Add `needs-human` only for what Deniz has to decide or do: a product decision, a new screen or look, legal text, a new source or licence mode, money, reaching people outside, deleting stored data or keeping it shorter, or a check that only a real iPhone can make. Name Deniz in a spec decision only for what Deniz decided in words: the review takes it as approval. Never remove `needs-human`, never close a `pause` issue or take its label off, never change the `AUTO_MERGE` variable, and never report a check result yourself.

## No slop (full list: docs/05-agentic-development.md §3)
No speculative abstractions, no comments restating code, no swallowed errors, no `any`, no hard-coded styles, no placeholder copy, no gradients/emoji/glass UI, every screen has loading/empty/error/offline.
services/edition must never import analytics code.
