# 010 — Your morning, wherever you are

Status: Draft
Milestone: Launch (docs/06-launch-plan.md, decision 3)
Design: to come. One design round, for choosing the delivery time (item 6).

## Why

Slowpaper launches worldwide, in English (launch plan, decision 3). Today every Edition is built once a day, at 06:30 London time (spec 005, spec 007 decision 5). A reader in Sydney gets that "morning" paper at 17:30, one in New York at 01:30, and both see London's date on the masthead. The daily read (J2) only works if the paper arrives in the reader's own morning, dated in the reader's own day. J3 also promises a delivery time the reader chooses. This spec does both, without one build per reader and with the hosted costs kept small.

## User stories

- As a reader anywhere, I want my paper to arrive in my own morning, so that it is today's paper when I sit down with it.
- As a reader, I want the date on the masthead to be my date, so that the paper never looks like yesterday's or tomorrow's.
- As a reader, I want to choose when my paper arrives, so that it fits my morning, or my evening.
- As a reader who travels, I want the paper to follow my phone's clock, so that it still arrives in my morning abroad.
- As the team, we want delivery to stay on time for every timezone, with an alarm when it is not, and within what our hosting plans allow.

## What to build

1. **Hourly Editions.** Every hour, the delivery run builds each Starter Paper's Edition and publishes it for that hour (an "hourly Edition"), so there is always one that is less than two hours old. Each hourly Edition covers the 24 hours before its cutoff, and leaves out stories the same hour's Edition the day before carried, as today's Edition does for yesterday's (spec 003).
   - Hourly Editions are published at `papers/<id>/hours/<YYYY-MM-DDTHH>Z.json` (the UTC hour of the run) and as `papers/<id>/latest.json`.
   - The `edition` table records the hour. A migration adds it and keeps the rows spec 005 wrote.
2. **An hourly story pool.** The same run publishes the story pool for the hour at `papers/pool/hours/<YYYY-MM-DDTHH>Z.json` and as `papers/pool/latest.json`, so the reader's own Paper prints from a pool no older than a Starter Paper's Edition (spec 009, item 4).
3. **One hourly run.** Ingest and delivery become one workflow that runs once an hour, started by pg_cron (ADR 0007): ingest, then the hourly Editions, the pool and the shelf. This replaces the hourly ingest and the 16 delivery runs a day. A run that fails part-way leaves what it published, and the next run fills in what is missing for its own hour only.
4. **Which Edition is the reader's.** The reader's Edition for a day is the hourly Edition of the UTC hour that starts one hour before their delivery time on that day, in the phone's timezone. An on-time Edition of that hour is published at least 30 minutes before the delivery time (item 9), and its stories are one to two hours old at delivery. Before today's delivery time, the reader keeps yesterday's. The phone works out the hour from the delivery time alone, so it fetches one known file, and falls back to `latest.json` only if that file is missing.
5. **The reader's date.** The masthead, the colophon, the shelf and "Next edition" show the date and time where the reader is: the local date of their delivery time, never the server's or London's. The Edition bundle keeps its cutoff in UTC; the phone formats it.
6. **Choosing the delivery time.** The reader can set one delivery time, on the quarter hour, which applies to whichever Paper they read, Starter or their own. It starts at 06:30. It is set from the end of the Edition, where "Next edition" already names it (spec 004). A new time takes effect from the next delivery: today's Edition stays as it is.
7. **The phone's timezone.** The delivery time is in the phone's current timezone, read from the phone, with no location permission. After a timezone change the next Edition follows the new clock, and the Edition already on the phone stays as it is.
8. **Background download** (spec 005, item 5) fetches the reader's Edition, or prints the reader's own Paper from the pool, once their delivery time has passed, as it does today for 06:30 London.
9. **On time, per hour.** An hourly Edition is on time when it is published within 30 minutes of the top of its hour. The run fails, and so raises the alarm (spec 005), when any Paper's Edition or the pool for its hour is missing at the end of the run, or was published late. The feed-quality report gains a line: the share of hours this week whose Editions were on time, against 99% (product spec §7).
10. **Retention.** Hourly Editions are kept for 7 days and hourly pools for 2 days, then deleted by the run. The newest Edition for each Paper and day is kept as it is today, at its dated path (spec 005, item 3), until Back Issues decide what to keep.
11. **ADR 0008** records hourly Editions and the single hourly run, replacing what ADR 0005 said about one build per day.

## Acceptance criteria

- [ ] **Hourly.** Given an ingested database and a clock at 14:10 UTC, when the hourly run runs, then each Starter Paper has an Edition at `papers/<id>/hours/<date>T14Z.json` and as `latest.json`, the pool has one for 14Z, and the `edition` table has a row per Paper for that hour.
- [ ] **Again.** Given the run for 14Z has published every Paper, when it runs again within the hour, then nothing is built or written again.
- [ ] **Window.** Given hourly Editions for 14Z yesterday and today, then today's leaves out every story yesterday's 14Z Edition carried, and covers the 24 hours before its cutoff.
- [ ] **Which Edition.** Given a delivery time of 06:30 in Asia/Kolkata (UTC+5:30), when the phone asks for the 21 Dec Edition, then it fetches the hourly Edition of 00Z on 21 Dec: 06:30 there is 01:00 UTC, and the hour starting one hour earlier is 00Z. Tested for timezones on the hour, the half and the quarter hour, both sides of a daylight-saving change, and a delivery time just after midnight.
- [ ] **Before the time.** Given a delivery time of 07:00 and a clock at 06:45 local, then the phone shows yesterday's Edition and does not fetch a new one.
- [ ] **Missing hour.** Given the hourly file the phone wants answers 404, then it fetches `latest.json`, and shows it only if that Edition's cutoff is before the reader's delivery time.
- [ ] **Your date.** Given a reader in Australia/Sydney (UTC+11) with a delivery time of 06:30, then their Edition is the one of 18Z on 20 Dec, the masthead reads "Monday, 21 December 2026", and "Next edition" names 06:30.
- [ ] **Choose.** Given the end of the Edition, when the reader sets 07:15, then "Next edition" says 07:15, tomorrow's Edition is the one of the hour starting at 06:15 local, rounded down to its UTC hour, and today's Edition is unchanged. The choice survives restarting the app.
- [ ] **Own Paper.** Given the reader's own Paper and a delivery time of 06:30 in America/New_York, then the phone prints it from the pool of 10Z (06:30 there is 11:30 UTC; the pool is published by 10:30 UTC), and its masthead shows the New York date.
- [ ] **Travel.** Given a reader in Europe/London who moves the phone to America/Los_Angeles after reading, then the next Edition arrives at their delivery time in Los Angeles, and the Edition on the phone is unchanged.
- [ ] **Late.** Given a run that publishes the 14Z Editions at 14:41 UTC, then the run fails once with a line naming the Papers and the minutes late. Given a run where the pool for 14Z failed, then it fails too, after every Paper has had its turn.
- [ ] **Retention.** Given hourly Editions older than 7 days and pools older than 2 days in storage, when a run finishes, then they are deleted, and every Paper keeps one dated Edition per day.
- [ ] **On-time report.** Given a week of runs, then `pnpm feed-report` prints the share of on-time hours, per Paper and for the pool.
- [ ] **Cost.** The single run's measured length, times 24 runs a day, fits the GitHub Actions minutes the repository's plan includes, with room for CI. Storage stays under 1 GB with retention. Both figures are written into this spec under "Measured".
- [ ] **Fast.** Fetching the reader's Edition stays one request of about 17 KB, as today. Opening the app still shows the first story within 5 seconds on a cold start (tenet 4).
- [ ] **Accessibility.** Given VoiceOver, then the delivery time control is one adjustable element that reads the time and changes it by a quarter hour, and the largest text keeps it whole.

## States

- **Loading:** as today: the paper colour and the masthead, now with the reader's date.
- **Empty:** a quiet hour (no stories in a Paper's window) prints as a quiet day does (spec 004). A reader who chooses a time before the first hourly Edition of a new day keeps yesterday's, with "Next edition" saying when.
- **Error:** a missing hourly file falls back to `latest.json` (item 4). A failed fetch shows the saved Edition with the existing notice.
- **Offline:** the saved Edition, as today. Changing the delivery time works offline: it only changes what the phone asks for next.
- **Largest Dynamic Type, Dark, VoiceOver order:** the delivery time control follows the end of the Edition's order: after "Next edition", before "Read another paper". Light and dark, default and largest text, in the design round.

## Out of scope

- The morning notification: spec 011. It will use the delivery time from this spec.
- A settings page: spec 012. This spec's control lives at the end of the Edition; spec 012 may add a second way in.
- A delivery time per Paper, or different times on different days (weekends).
- The Weekend edition, Week in Review and Back Issues (M4). Retention (item 10) keeps what Back Issues will need.
- Local news, and Starter Papers chosen by region. Every reader sees the same Starter Papers.
- Edition length (Quick, Standard, Full; J3).
- Moving the runs off GitHub Actions. Considered only if the Cost criterion fails (open question 3).

## Tenet check

- **Does anything here use engagement for selection?** No. Selection is unchanged (spec 003): the reader's settings, the articles and time. The hour of the Edition is set by the reader's delivery time.
- **Does it add a notification, badge or infinite surface?** No. One Edition a day, as before. The notification is spec 011's, and opt-in.
- **Does it delay the first story?** No. The phone still fetches one small Edition, from a path it can work out without asking the server first.
- **Performance risk?** None on the phone. On the server, 24 runs a day instead of 16 shorter ones, which the Cost criterion measures.
- **Private by design (tenet 9).** The delivery time and the timezone stay on the phone. The server builds the same hourly Editions for everyone and never learns who reads which.
- **Respect the publisher (tenet 8).** Unchanged: the same sources, the same fields.

## Open questions

1. **Server-built hourly Editions, or print every Paper on the phone?** This spec builds Starter Paper Editions on the server every hour (item 1), so each reader still downloads about 17 KB, and future sharing (M3) has one Edition to link to. The alternative prints Starter Papers on the phone from the hourly pool, as the reader's own Paper already is: no Edition builds on the server at all, but each reader downloads the 272 KB pool, about 16 times more, and the Supabase egress grows to match.
2. **One delivery time for the reader, or one per Paper?** This spec has one for the reader (item 6), since a reader reads one Paper at a time.
3. **GitHub Actions minutes.** The repository is private. A run takes about 2 to 2.5 minutes, and GitHub bills each run's minutes rounded up, so 24 runs a day come to about 2,200 minutes a month. The free plan for a private repository includes 2,000. Hourly ingest alone already runs at that rate since 19 Dec. The options: make the repository public (Actions are free for public repositories), move to GitHub Pro (3,000 minutes), or pay for the extra minutes.
4. **The range of delivery times.** Any quarter hour of the day (an evening paper is possible), or mornings only, for example 04:00 to 11:00?
