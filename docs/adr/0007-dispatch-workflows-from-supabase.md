# ADR 0007 — Start the scheduled workflows from Supabase pg_cron

Date: 2026-12-19 · Status: Accepted. Decisions 2 to 4 are amended by ADR 0008: one hourly run, dispatched at 7 minutes past the hour, with an hourly GitHub fallback.

## Context
ADR 0005 runs `pnpm edition:deliver` from a GitHub Actions schedule every 15 minutes. It expected GitHub to start some runs late or skip a few, and relied on the 60-minute build lead and catching up to absorb that.

GitHub did much worse. From 18 December 12:00 to 19 December 07:00 UTC, Deliver Editions (`*/15 * * * *`) ran on schedule 4 times instead of about 76: at 18:10, 22:04, 01:22 and 06:52. Hourly ingest (`7 * * * *`) also ran 4 times, a few minutes before each of those. Both workflows were picked up together every 3.5 to 5.5 hours, so the delay belongs to the repository's schedule and not to either cron line. Nothing in the workflows causes it: they are on the default branch, and the cron lines are valid. GitHub's documentation says only that scheduled runs "can be delayed during periods of high loads" and that queued jobs may be dropped. It gives no bound.

The Masthead Daily's 19 December Edition was published at 06:52, 22 minutes after its 06:30 delivery time. Spec 002's measurement week, which needs 168 hourly passes, had a handful.

The repository is private, on GitHub Free: a $12 monthly allowance, about 2,000 standard Linux minutes. If GitHub kept to the old schedule, deliver (96 runs of about 40 seconds a day) and ingest (24 runs of about 2 minutes) would use 3,300 to 4,300 minutes a month before CI, depending on how GitHub rounds a short run.

## Decision
1. **pg_cron in the existing Supabase project starts both workflows** through GitHub's `workflow_dispatch` endpoint, using `pg_net`. `packages/db/supabase/dispatch.sql` holds the function and the two jobs, and is run once in the project's SQL editor. It is not a Drizzle migration, because PGlite has no pg_cron.
2. **Deliver Editions is started every 15 minutes from 04:00 to 07:45 UTC**, 16 runs a day. That window holds a 05:30 build and 06:30 delivery in Europe/London in both GMT and BST, with time to catch up. Every Starter Paper delivers at 06:30 London in M1 (spec 007). A Paper delivered at another time needs the window widened.
3. **Hourly ingest is started at 7 minutes past every hour**, and loses its GitHub schedule so that a late GitHub run never adds a second pass.
4. **Deliver Editions keeps a GitHub schedule as a fallback**, at 05:50, 06:50 and 07:50 UTC. If dispatching stops, a fallback run still publishes, late, and raises the late alarm.
5. **The dispatch token is a fine-grained personal access token** for this repository only, with the Actions permission set to read and write. You create it and save it in the project's Vault as `github_dispatch_token`. It never reaches the repository or a workflow.

## Alternatives considered
- **More cron lines, staggered off the hour.** No secret and the smallest change, but the delay is per repository, so more lines would be delayed together.
- **A longer build lead**, for example building at 00:30 for a 06:30 delivery. It covers the gaps seen so far but not GitHub's, which have no bound, and the Edition would miss the night's news. Ingest would stay broken.
- **Moving delivery off GitHub Actions**, to a worker on Fly.io or Railway (ADR 0005's alternative) or a Supabase Edge Function. It gives exact timing without a token, but it is a new host, or a port of the edition service to Deno, before there are per-reader Papers. It comes back with M2.
- **Making the repository public**, which removes the minutes limit. It does not change the scheduling, and the repository is private on purpose.

## Consequences
- Runs start within a minute of their time, unless GitHub's runners themselves are queued.
- The project now holds a GitHub token. It can start this repository's workflows and do nothing else there. When it expires or is revoked, dispatching stops, and the fallback runs raise the late alarm. The README section "Delivery" lists how to replace it.
- Delivery already depended on the Supabase project for the database and storage, so its scheduler adds no new place to fail.
- `pg_net` does not retry. A dispatch GitHub refuses shows in `net._http_response`, and the next one 15 minutes later tries again.
- Minutes on GitHub Free: up to about 480 a month for delivery, 1,440 for ingest and a few hundred for CI. That is near the 2,000 allowance, so CI or a fifth Paper's build time could push it over. When the allowance runs out, private-repository workflows stop until the month ends. Ingest is the largest share and can move to every two hours after the measurement week if needed.
- An Edition published after its delivery time now fails the run that published it, naming the Paper, the date and the minutes late (spec 005, item 4). On 19 December that would have raised the alarm.
