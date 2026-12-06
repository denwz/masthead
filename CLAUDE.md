# Masthead

A calm, finite, daily newspaper the reader edits themselves. Mobile/tablet first (iOS → iPad → web → Android). Not a feed, not social.

## Tenets (tie-breakers, in order) — full text: docs/01-principles.md
1. The reader is the editor: selection uses only the reader's own rules. Never engagement, never monetization.
2. Finite over infinite: every surface has an end.
3. Calm by default: no ads in flow, no badges, notifications opt-in and ≤ 1/day.
4. Five seconds to the first story.
5. Speed is a feature: < 100 ms response, no dropped frames.
6. Typography is the interface.
7. Respect the publisher: no rewriting articles, honour licences.
8. Private by design: analytics never reach the edition builder.

## Domain words
Paper, Edition, Section, Source, Story, Article, Rule, Starter Paper, Clipping, Back Issues, Developing Story. Definitions: docs/02-product-spec.md §1. Use them in code and copy.

## Layout
- apps/reader — Expo app (Expo Router routes in app/, logic in features/)
- services/{api,ingest,edition} — backend
- packages/core — domain + pure edition logic, no I/O
- packages/ui — design tokens and components (only source of colours/fonts/sizes)
- packages/db — Drizzle schema + migrations
- docs/ — vision, principles, spec, architecture, design, adr/, specs/
- spikes/ — throwaway prototypes; never imported by apps/ or services/

## Commands
(fill in once scaffolded) pnpm install · pnpm check (typecheck+lint+test) · pnpm reader:ios · pnpm e2e

## How we work
- Read the feature spec in docs/specs/ before changing code. If code and spec disagree, stop and ask.
- Plan mode for anything touching > 3 files. Tests first for logic in packages/core.
- Finish with `/verify` and include evidence (test output, simulator screenshots light/dark, largest Dynamic Type).
- Conventional Commits; branch per spec (feat/NNN-name). Never push to main, never force-push. Never merge on your own initiative: merge only a branch the user names in chat.

## No slop (full list: docs/05-agentic-development.md §3)
No speculative abstractions, no comments restating code, no swallowed errors, no `any`, no hard-coded styles, no placeholder copy, no gradients/emoji/glass UI, every screen has loading/empty/error/offline.
services/edition must never import analytics code.
