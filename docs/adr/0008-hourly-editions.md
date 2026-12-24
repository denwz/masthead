# ADR 0008 — Hourly Editions from one hourly run

Date: 2026-12-20 · Status: Accepted. Amends ADR 0005 (one build a day) and ADR 0007 (two dispatched workflows).

## Context
ADR 0005 builds each Starter Paper's Edition once a day, at 05:30 for a 06:30 London delivery, and ADR 0007 has pg_cron start that build every 15 minutes from 04:00 to 07:45 UTC, beside an hourly ingest. Slowpaper launches worldwide (launch plan, decision 3), and spec 010 lets every reader choose any quarter hour of the day as their delivery time, in the phone's own timezone. A once-a-day build serves one timezone's morning. One build per reader would need the server to know who reads when, which tenet 9 rules out.

## Decision
1. **Every hour, the server builds each Starter Paper's Edition and the story pool for that UTC hour**, cut off within that hour, the same for everyone, at `papers/<id>/hours/<YYYY-MM-DDTHH>Z.json` and as `latest.json` (spec 010, items 1 and 2). The `edition` table records the hour; the pool is recorded there as paper `pool`.
2. **The phone picks the hour.** The reader's Edition is the hourly Edition of the UTC hour that starts one hour before their delivery time. The phone works that out from its own clock and fetches one file. If that file is missing, it uses `latest.json` if that was cut off before the delivery, and otherwise the newest of the six hours before (spec 010, item 4 and decisions 21 and 22, 23 December 2026). The phone dates the Edition and "Next edition" where it is (spec 010, items 5 and 7).
3. **One hourly run**, `.github/workflows/hourly.yml`: migrate, ingest, then deliver. pg_cron starts it at 7 minutes past every hour (`packages/db/supabase/dispatch.sql`), replacing the two jobs of ADR 0007. Delivery runs even when ingest fails, from what was fetched before, and the run then fails.
4. **`deliver.yml` stays as the fallback**, delivery only, on GitHub's schedule at 50 minutes past every hour. It delivers the hour whose on-time mark passed last, so a run GitHub starts in the next hour never builds that hour ahead of its ingest pass, and it builds nothing for an hour already published. When dispatching has stopped, it publishes late and fails, which raises the alarm.
5. **On time means published within 30 minutes of the top of the hour.** That leaves at least 30 minutes before any delivery the hour serves. A late, missing or failed Paper or pool fails the run, after every Paper has had its turn. `pnpm feed-report` shows the share of on-time hours this week, against 99%.
6. **Retention:** hourly Editions are deleted after 7 days and hourly pools after 2. The first hourly Edition at or after each Paper's own delivery hour is also written to the dated path `papers/<id>/editions/<date>.json` and never deleted, so a dated Edition per Paper and day is kept for Back Issues.

## Alternatives considered
- **Print every Edition on the phone from the hourly pool**, as the reader's own Paper is (spec 009). One file for all Papers, but about 270 KB instead of about 17 KB per open, and nothing on the server to share a link to later (M3).
- **One build per timezone's morning.** Fewer files, but readers choose any quarter hour (spec 010, decision 3), so the hours a day needs are all of them.
- **Builds on demand at the reader's time.** Exact, but a server that learns each reader's time (tenet 9) and a request path that can fail at the moment of delivery.

## Consequences
- 24 runs a day, each an ingest pass and five builds. The repository is public (spec 010, decision 4), so GitHub Actions minutes cost nothing. The measured run length is in spec 010, "Measured".
- Storage holds about 7 × 24 Editions per Paper and 2 × 24 pools, plus the dated Editions: well under the 1 GB of Supabase's free plan.
- A reader whose delivery time is in the first half of an hour gets stories one to two hours old; nobody waits on a build.
- The phone never sends the server its delivery time or timezone. The hourly file it fetches does hint at the reader's delivery hour, in storage access logs beside the address it comes from. Nothing reads those logs, and selection never uses them (tenets 1 and 9). A trip abroad moves the next delivery to the new clock; the Edition already on the phone stays.
- `ingest.yml` is gone. Spec 002's hourly passes now come from the hourly run.
