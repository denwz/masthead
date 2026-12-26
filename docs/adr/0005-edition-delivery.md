# ADR 0005 — Deliver Editions from GitHub Actions to Supabase Storage

Date: 2026-12-18 · Status: Accepted. Decision 1's schedule is amended by ADR 0007, and the once-a-day build by ADR 0008 (hourly Editions).

## Context
Spec 005 delivers each Paper's Edition before its delivery time: built, stored, and served to the app from a CDN, so it is on the phone when the reader opens it. In M1 there is one provisional Paper, then a handful of Starter Papers, and a few internal TestFlight testers. Each reader's own Paper arrives in M2. The database is already a hosted Supabase Postgres, which the ingest workflow writes to from GitHub Actions (spec 002).

## Decision
1. **Builds run on GitHub Actions.** The Deliver Editions workflow runs `pnpm edition:deliver` every 15 minutes. Since ADR 0007, pg_cron in the Supabase project starts it, because GitHub's schedule did not. A run builds every Paper whose build time has passed today, which is 60 minutes before its delivery time in its own timezone, and which has no Edition for today yet. Each Edition is built from the Paper's previous published Edition. A late or skipped run is caught up by the next one. The run fails when a build fails, and when a Paper's delivery time has passed with no Edition for today: the late alarm.
2. **Bundles live in Supabase Storage**, in a public bucket served through Supabase's CDN, in the same project as the database. Each Edition is two objects:
   - `papers/<paper>/editions/<date>.json` is written once, never overwritten, and sent with `Cache-Control: public, max-age=31536000, immutable`. Since spec 015 the one exception is a withdrawn source, whose stories are taken out of it, and caches keep it for a day;
   - `papers/<paper>/latest.json` is replaced with each new Edition and sent with `Cache-Control: public, max-age=60`. The app reads this one.
3. **The `edition` table** records each published Edition (its Paper, date, cutoff, build and publish times, and storage path), one per Paper and date. Its times give the on-time rate.
4. Storage is reached through a small `EditionStorage` interface in `services/edition`. Its local-folder version serves development and tests, so nothing needs Supabase to be built or tested.

## Alternatives considered
- **A worker on Fly.io or Railway with a pg-boss queue** (docs/03-architecture.md §3). It gives exact timing and scales to a build per reader, but it is a second host to run and pay for before there are per-reader Papers. It comes back with M2.
- **Cloudflare R2 behind Cloudflare's CDN.** Downloads cost nothing, but it adds a second provider and account next to Supabase.

## Consequences
- GitHub can start scheduled runs late or skip them under load (spec 002). The 60-minute lead and catching up absorb that, and the late alarm shows when they don't. If TestFlight shows late Editions, the worker alternative is the way out. On the first day GitHub ran the schedule every few hours, so ADR 0007 starts the runs from Supabase pg_cron instead.
- The service role key that uploads bundles is a repository secret, next to `INGEST_DATABASE_URL`. The bucket is public for reading, and the app sends no key and no identifier.
- Delivery was switched on on 18 December 2026, in a project in Frankfurt (eu-central-1). The README section "Delivery" lists the steps to set it up again.
- Supabase's CDN sends both objects' Cache-Control exactly as written; this was checked on the first delivery.
- Every table has row level security on and no policies, so Supabase's public Data API cannot read or write them. The services connect as the tables' owner, which the policies do not bind.
