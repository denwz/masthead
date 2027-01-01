# 010 — Your morning, wherever you are

Status: Shipped. The addition at the end, "The shelf shows the paper you'll open", was built on 24 December 2026 (denwz/masthead#77).
Milestone: Launch (docs/06-launch-plan.md, decision 3)
Design: picked on 20 Dec 2026 (decision 5): direction A, the Sheet, in docs/design/010-delivery-time/. Screenshots of the end of the Edition and the sheet in light and dark, and at the largest text, drawn on the iPhone 18 Pro simulator. The three directions of the round are there too (`round-*.png`). The prototype is on the unmerged branch `spike/010-delivery-time-prototype`, a reference and never imported.

## Why

Slowpaper launches worldwide, in English (launch plan, decision 3). Today every Edition is built once a day, at 06:30 London time (spec 005, spec 007 decision 5). A reader in Sydney gets that "morning" paper at 17:30, one in New York at 01:30, and both see London's date on the masthead. The daily read (J2) only works if the paper arrives in the reader's own morning, dated in the reader's own day. J3 also promises a delivery time the reader chooses. This spec does both, without one build per reader and with the hosted costs kept small.

## User stories

- As a reader anywhere, I want my paper to arrive in my own morning, so that it is today's paper when I sit down with it.
- As a reader, I want the date on the masthead to be my date, so that the paper never looks like yesterday's or tomorrow's.
- As a reader, I want to choose when my paper arrives, so that it fits my morning, or my evening.
- As a reader who travels, I want the paper to follow my phone's clock, so that it still arrives in my morning abroad.
- As the team, we want delivery to stay on time for every timezone, with an alarm when it is not, and within what our hosting plans allow.

## What to build

1. **Hourly Editions.** Every hour, the delivery run builds each Starter Paper's Edition and publishes it for that hour (an "hourly Edition"), so there is always one that is less than two hours old. Each hourly Edition covers the 24 hours before its cutoff, and leaves out stories the same hour's Edition the day before carried, as today's Edition does for yesterday's (spec 003). Places left are filled with older stories that the same hour's last three Editions didn't carry (spec 015).
   - Hourly Editions are published at `papers/<id>/hours/<YYYY-MM-DDTHH>Z.json` (the UTC hour of the run) and as `papers/<id>/latest.json`.
   - The `edition` table records the hour. A migration adds it and keeps the rows spec 005 wrote.
2. **An hourly story pool.** The same run publishes the story pool for the hour at `papers/pool/hours/<YYYY-MM-DDTHH>Z.json` and as `papers/pool/latest.json`, so the reader's own Paper prints from a pool no older than a Starter Paper's Edition (spec 009, item 4).
3. **One hourly run.** Ingest and delivery become one workflow that runs once an hour, started by pg_cron (ADR 0007): ingest, then the hourly Editions, the pool and the shelf. This replaces the hourly ingest and the 16 delivery runs a day. A run that fails part-way leaves what it published, and the next run fills in what is missing for its own hour only.
4. **Which Edition is the reader's.** The reader's Edition for a day is the hourly Edition of the UTC hour that starts one hour before their delivery time on that day, in the phone's timezone. An on-time Edition of that hour is published at least 30 minutes before the delivery time (item 9), and its stories are one to two hours old at delivery. Before today's delivery time, the reader keeps yesterday's. The phone works out the hour from the delivery time alone, so it fetches one known file. If that file is missing, it fetches `latest.json`, and uses it only if it was cut off before the delivery time. If it was cut off later, the phone tries the six hours before the missing one, newest first, and uses the first it finds (decision 21). That Edition is today's paper: it has today's date and no late line, and it stays for the day even if the missing file is published later (decision 22). All these tries together get the five seconds one fetch gets. If they find nothing, the reader keeps yesterday's, marked late.
5. **The reader's date.** The masthead, the colophon, the shelf and "Next edition" show the date and time where the reader is: the local date of their delivery time, never the server's or London's. The Edition bundle keeps its cutoff in UTC; the phone formats it.
6. **Choosing the delivery time.** The reader can set one delivery time, on the quarter hour, which applies to whichever Paper they read, Starter or their own. Any quarter hour of the day can be chosen, 00:00 to 23:45 (decision 3). It starts at 06:30. It is set from the end of the Edition, where "Next edition" already names it (spec 004): a quiet "Change the time" link under that line opens the Delivery time sheet (decisions 5 to 8). A new time takes effect from the next delivery: today's Edition stays as it is.
7. **The phone's timezone.** The delivery time is in the phone's current timezone, read from the phone, with no location permission. After a timezone change the next Edition follows the new clock, and the Edition already on the phone stays as it is.
8. **Background download** (spec 005, item 5) fetches the reader's Edition, or prints the reader's own Paper from the pool, once their delivery time has passed, as it does today for 06:30 London.
9. **On time, per hour.** An hourly Edition is on time when it is published within 30 minutes of the top of its hour. The run fails, and so raises the alarm (spec 005), when any Paper's Edition or the pool for its hour is missing at the end of the run, or was published late. It also fails, once, when no run published one or more of the hours just before its own, and names the Papers, or the pool, and those hours. It does not build them (item 3), and hours before a Paper's first Edition don't count. The feed-quality report gains a line: the share of hours this week whose Editions were on time, against 99% (product spec §7).
10. **Retention.** Hourly Editions are kept for 7 days and hourly pools for 2 days, then deleted by the run. The newest Edition for each Paper and day is kept as it is today, at its dated path (spec 005, item 3), until Back Issues decide what to keep.
11. **ADR 0008** records hourly Editions and the single hourly run, replacing what ADR 0005 said about one build per day.

## Acceptance criteria

- [x] **Hourly.** Given an ingested database and a clock at 14:10 UTC, when the hourly run runs, then each Starter Paper has an Edition at `papers/<id>/hours/<date>T14Z.json` and as `latest.json`, the pool has one for 14Z, and the `edition` table has a row per Paper for that hour.
- [x] **Again.** Given the run for 14Z has published every Paper, when it runs again within the hour, then nothing is built or written again.
- [x] **Window.** Given hourly Editions for 14Z yesterday and today, then today's leaves out every story yesterday's 14Z Edition carried, and covers the 24 hours before its cutoff.
- [x] **Which Edition.** Given a delivery time of 06:30 in Asia/Kolkata (UTC+5:30), when the phone asks for the 21 Dec Edition, then it fetches the hourly Edition of 00Z on 21 Dec: 06:30 there is 01:00 UTC, and the hour starting one hour earlier is 00Z. Tested for timezones on the hour, the half and the quarter hour, both sides of a daylight-saving change, and a delivery time just after midnight.
- [x] **Before the time.** Given a delivery time of 07:00 and a clock at 06:45 local, then the phone shows yesterday's Edition and does not fetch a new one.
- [x] **Missing hour.** Given the hourly file the phone wants answers 404, then it fetches `latest.json`, and shows it only if that Edition's cutoff is before the reader's delivery time.
- [x] **Missed hours.** Given a delivery time of 06:30 in Europe/London, no file for 05Z on 14 Dec and a `latest.json` cut off after 06:30, when the reader opens the app at 08:30 or at 20:00, then they get the 04Z Edition, dated 14 December, with no late line, whether or not they had an Edition before. Given 04Z is missing too, then they get 03Z, and so on back to 23Z on 13 Dec. Given all seven are missing, then a reader with yesterday's Edition keeps it with the late line, and a new reader sees the error page. The same holds for the reader's own Paper and the hourly pools.
- [x] **It stays.** Given a reader who got an earlier Edition because their hour was missing, when that hour's file is published later and they open the app again before their next delivery, then their paper is unchanged.
- [x] **Five seconds in all.** Given a missing hour and a server that stops answering during the tries, then the phone gives up five seconds after the first request, not five seconds after each.
- [x] **Your date.** Given a reader in Australia/Sydney (UTC+11) with a delivery time of 06:30, then their Edition is the one of 18Z on 20 Dec, the masthead reads "Monday, 21 December 2026", and "Next edition" names 06:30.
- [x] **Choose.** Given the end of the Edition, when the reader sets 07:15, then "Next edition" says 07:15, tomorrow's Edition is the one of the hour starting at 06:15 local, rounded down to its UTC hour, and today's Edition is unchanged. The choice survives restarting the app.
- [x] **Own Paper.** Given the reader's own Paper and a delivery time of 06:30 in America/New_York, then the phone prints it from the pool of 10Z (06:30 there is 11:30 UTC; the pool is published by 10:30 UTC), and its masthead shows the New York date.
- [x] **Travel.** Given a reader in Europe/London who moves the phone to America/Los_Angeles after reading, then the next Edition arrives at their delivery time in Los Angeles, and the Edition on the phone is unchanged.
- [x] **Late.** Given a run that publishes the 14Z Editions at 14:41 UTC, then the run fails once with a line naming the Papers and the minutes late. Given a run where the pool for 14Z failed, then it fails too, after every Paper has had its turn.
- [x] **Retention.** Given hourly Editions older than 7 days and pools older than 2 days in storage, when a run finishes, then they are deleted, and every Paper keeps one dated Edition per day.
- [x] **On-time report.** Given a week of runs, then `pnpm feed-report` prints the share of on-time hours, per Paper and for the pool.
- [x] **Cost.** The single run's measured length, times 24 runs a day, fits the GitHub Actions minutes the repository's plan includes, with room for CI. Storage stays under 1 GB with retention. Both figures are written into this spec under "Measured".
- [x] **Fast.** Fetching the reader's Edition stays one request of about 17 KB, as today. Opening the app still shows the first story within 5 seconds on a cold start (tenet 4).
- [x] **Accessibility.** Given VoiceOver, then the delivery time control is one adjustable element that reads the time and changes it by a quarter hour, and the largest text keeps it whole.

## States

- **Loading:** as today: the paper colour and the masthead, now with the reader's date.
- **Empty:** a quiet hour (no stories in a Paper's window) prints as a quiet day does (spec 004). A reader who chooses a time before the first hourly Edition of a new day keeps yesterday's, with "Next edition" saying when.
- **Error:** a missing hourly file falls back to `latest.json`, then to the six hours before it (item 4). A failed fetch shows the saved Edition with the existing notice.
- **Offline:** the saved Edition, as today. Changing the delivery time works offline: it only changes what the phone asks for next.
- **Largest Dynamic Type, Dark, VoiceOver order:** the delivery time control follows the end of the Edition's order: after "Next edition", before "Read another paper". Light and dark, default and largest text, in the design round.

## Out of scope

- The morning notification: spec 011. It will use the delivery time from this spec.
- A settings page: spec 012. This spec's control lives at the end of the Edition; spec 012 may add a second way in.
- A delivery time per Paper, or different times on different days (weekends). Which days a paper comes on: spec 021, step 3.
- The Weekend edition, Week in Review and Back Issues (M4). Retention (item 10) keeps what Back Issues will need.
- Local news, and Starter Papers chosen by region. Every reader sees the same Starter Papers.
- Edition length (Quick, Standard, Full; J3).
- Moving the runs off GitHub Actions. Considered only if the Cost criterion fails.

## Tenet check

- **Does anything here use engagement for selection?** No. Selection is unchanged (spec 003): the reader's settings, the articles and time. The hour of the Edition is set by the reader's delivery time.
- **Does it add a notification, badge or infinite surface?** No. One Edition a day, as before. The notification is spec 011's, and opt-in.
- **Does it delay the first story?** No. The phone still fetches one small Edition, from a path it can work out without asking the server first.
- **Performance risk?** None on the phone. On the server, 24 runs a day instead of 16 shorter ones, which the Cost criterion measures.
- **Private by design (tenet 9).** The delivery time and the timezone stay on the phone. The server builds the same hourly Editions for everyone and never learns who reads which.
- **Respect the publisher (tenet 8).** Unchanged: the same sources, the same fields.

## Open questions

None left: see the decisions.

## Decisions (20 Dec 2026)

1. **Hourly Editions are built on the server** (item 1), not printed on the phone from the pool. Each reader still fetches one Edition of about 17 KB, and later sharing (M3) has one Edition to link to.
2. **One delivery time for the reader** (item 6), whichever Paper they read.
3. **Any quarter hour of the day**, 00:00 to 23:45, so an evening paper or a night-shift morning works too. The default is 06:30.
4. **The repository becomes public**, so GitHub Actions minutes are free and 24 runs a day cost nothing (Cost criterion). A gitleaks scan of all 173 commits on 20 Dec 2026 found no secrets. Commits carry their authors' email addresses, which become public too.
5. **Direction A, the Sheet.** "Change the time", a quiet link under "Next edition", opens a sheet titled "Delivery time", like the editor's sheets (spec 009). It says "Your paper arrives at this time, wherever your device is."
6. **The time is set large, between − and +**, which step it by a quarter hour and keep stepping while held, wrapping past midnight. VoiceOver reads the three as one adjustable element, "Delivery time, 06:30", changed by a quarter hour with a swipe (Accessibility criterion).
7. **Five common times to jump to**: 05:30, 06:30, 07:30, 08:30 and 18:00, under the stepper; the chosen one is in ink, the others muted. They are shortcuts, not a recommendation, and never reorder.
8. **Every change saves at once**, as in the editor, and the line at the foot of the sheet says when it takes effect: "From tomorrow, your paper arrives at 07:15. Today’s stays as it is." "Done" closes the sheet. "Next edition" then names the new time.

## Decisions made while building (20 Dec 2026)

9. **The dated Edition** (item 10) is the first hourly Edition at or after the hour that serves each Paper's own delivery, 06:30 London for every Starter Paper. It is written to `papers/<id>/editions/<date>.json` once and never replaced or deleted.
10. **The pool is recorded in the `edition` table as paper `pool`**, so its on-time share and retention come from the same rows as the Papers'. It has no dated files: Back Issues reprint Starter Papers, and the reader's own Paper is printed on the phone.
11. **The previous Edition** for an hour's window (item 1) is the newest one cut off more than 23 hours before the hour: the same hour yesterday when it was published, otherwise the one before it.
12. **Late is measured from the on-time mark**, half past the hour, and a run that deletes expired files and fails to fails too, after everything else is published.
13. **pg_cron starts the hourly run at 7 minutes past the hour**, as spec 002's ingest asks; the fallback runs at 50 minutes past on GitHub's schedule.
14. **The phone re-dates every Edition with its own clock**, when it is fetched and each time it opens: the date of the reader's delivery that the cutoff serves, the phone's timezone, and the next delivery on the day after that date. "Next edition" therefore follows a new time or a trip at once, and the Edition itself stays (items 6 and 7).
15. **The sheet's foot line** names when the new time starts from the Edition on screen: "From tomorrow, your paper arrives at 07:15. Today’s stays as it is." once today's paper is there, and "From today, your paper arrives at 07:15." while the phone still has an older one.
16. **Shelf front pages carry their cutoff**, so the shelf dates them where the reader is. Since 24 December the shelf takes its pages from the Editions themselves, and uses this only for a quiet Paper ("The shelf shows the paper you'll open", item 5).
17. **The fixture Edition's cutoff moved to 05:30 UTC** on 14 December 2026, so it is the 14 December paper in London and in Amsterdam, where the simulator runs.
18. **An Edition's cutoff stays inside its hour.** A run that crosses into the next hour cuts off at the hour's last millisecond, so it never prints past the deliveries its hour serves.
19. **The fallback run delivers the hour whose on-time mark passed last** (`--fallback`). GitHub starts it late, sometimes in the next hour, and it must not build that hour before the hourly run's ingest pass.
20. **Times the clocks skip** come out an hour later on the same day in every zone, including Santiago and Havana, which skip midnight.

## Decision (23 Dec 2026)

21. **A missed hour no longer costs a reader the day's paper** (item 4). Before, once `latest.json` had moved past the delivery time, a reader whose hour was never built had no paper until the next day. Six hours back reaches the night before a 06:30 delivery, and an Edition from then is still dated today for every delivery time. Further back, the paper would miss too much of the night's news to pass as today's. Only a missing file sends the phone further back; any other failure is handled as before.
22. **An earlier Edition stays for the day** (item 4), like any other paper: today's never changes once the reader has it. The missing file can only still appear when a run is very late, and it would swap the stories for a paper that is an hour or so newer. The six-hour limit is only for going back past `latest.json`. In an outage that is still going on, `latest.json` may be older than that, and it is used as before: it is the newest paper there is.

## Measured

Measured on 22 December 2026, the day hourly delivery went live.

- **Run length (Cost).** The first two hourly runs took 2 min 20 s and 2 min 19 s: 88 s of each is the ingest pass, and about 20 s builds and publishes the four Papers, the pool and the shelf. pg_cron started the second, at 17:07 UTC. Both published everything by 13 minutes past the hour, against the on-time mark at 30. 24 runs a day come to about 55 minutes, or 1,700 a month, which cost nothing while the repository is public (decision 4). A private repository on GitHub Free includes 2,000 a month, which would leave little for CI.
- **Storage (Cost).** The bucket held 1.4 MB after the first run. An hour adds about 52 KB of Editions and 136 KB of pool, so retention should hold the hourly files near 16 MB, and the dated Editions add about 50 KB a day.
- **One request (Fast).** The Morning Brief's hourly Edition is 21 KB, 6 KB compressed on the way to the phone.
- **Cold start (Fast).** From the start of the launch to the first story, in a Release build on the iPhone 18 Pro simulator, freshly installed each time and fetching the live 16Z Edition: 2.7 to 3.8 s over five launches, median 2.9 s. Two dark launches took 2.6 and 2.8 s. The first launch after the simulator changed between light and dark is slower: one took 5.4 s, and in the other the first story had not appeared when the recording stopped at about 4.7 s. The splash screen stays up for that time. A phone has not been measured.

Not seen live yet: retention's first deletions, of pools on 24 December and of Editions on 29 December, and a full week of on-time hours in `pnpm feed-report`.

## The shelf shows the paper you'll open (24 Dec 2026)

Deniz picked option A on 24 December 2026.

### Why

A reader taps a front page on the shelf because of its main story, and the paper that opens can lead with another one. The shelf draws every Paper's newest hour (`papers/shelf.json`, item 3). A tap opens the Edition of the reader's own delivery (item 4), or today's Edition already saved on the phone. At a 06:30 delivery the shelf is already one hour newer, and the gap grows through the day. Before the delivery time the date differs too: the shelf has today's, the paper has yesterday's.

We saw this ourselves, on the simulator on 24 December. No reader has reported it. In the published Editions of 22 to 24 December, 42 hours of each Paper, this is how often the main story had changed:

| Shelf newer by | 1 hour | 6 hours | 12 hours |
|---|---|---|---|
| The Morning Brief | 27 of 41 | 36 of 36 | 30 of 30 |
| The World Desk | 25 of 41 | 36 of 36 | 30 of 30 |
| The Technology Ledger | 16 of 41 | 35 of 36 | 30 of 30 |
| The Culture Review | 4 of 41 | 17 of 36 | 22 of 30 |

So a new reader is likely to meet it on their first tap. That it bothers them is our guess. The cheapest check is to ask the first five testers which story they expected after the tap.

### Options

| | Hourly run | Hosted database | Data on the phone, compressed | Missed hours (decision 21) |
|---|---|---|---|---|
| **A. The phone draws the shelf from the four Editions a tap would open** (recommended) | No change | No change | About 15 KB when the shelf opens, instead of 1 KB. Nothing for Papers already saved that day | The same rule by the same code, so the two can't differ |
| **B. The run also writes a shelf for each hour**, and the phone fetches the one for its delivery | One more file an hour, about 3 KB, to alarm on and delete after 7 days | One more row an hour. No migration | About 1 KB, as now | A second fallback, for the shelf. When one Paper missed its hour, the two can still differ |
| **C. Do nothing** | No change | No change | As now | As now |
| **D. A tap opens the newest hour** | No change | No change | As now | Not used for a first pick |

A needs only the app. B is lighter on the phone but needs server work, and is still wrong for a saved Edition after a new delivery time or a trip. D breaks item 4: the next morning's paper could repeat stories, because an Edition leaves out only what the same hour's carried the day before (item 1).

### What to build (A)

1. **One way to find a paper.** For each Starter Paper, the shelf asks for the Edition exactly as a tap does: today's saved one, otherwise the one for the reader's delivery, with the missed-hours rule. It draws the main story, the two headlines and the date from that Edition.
2. **What the shelf fetched is saved**, as an opened Edition is, so the tap opens the paper that was shown without waiting for the network.
3. **The Paper being read** shows the Edition the reader just left, even when a newer one has arrived since.
4. **Two seconds, as now** (spec 007). All four are fetched at the same time. Pages that have arrived by then are shown, and the others show their name and description. Nothing is filled in later, so no page changes under the reader's thumb.
5. **A quiet Paper** keeps its last front page with stories (spec 007, decision 11). The shelf takes it from `papers/shelf.json`, and only if it is from a day before the quiet Edition, because that file follows the newest hour. Otherwise the Paper shows its name and description.
6. **A shelf left open** looks again when the reader comes back to the app after their next delivery time, or when the Edition under it was already yesterday's.

The shelf looks and moves as it does today. Only which stories and dates it prints can change.

### How we'll know it worked

- [x] **Same paper.** Given a delivery time of 06:30, when the reader opens the shelf at 06:35, at 14:00 or at 05:00 the next morning and taps any Paper, then the opened Edition has the main story and the date its page showed. Tested in Europe/London, America/New_York and Australia/Sydney.
- [x] **Missed hours.** Given one Paper's hour is missing and the others' are not, then its page and its opened Edition both come from the same earlier hour.
- [x] **Already saved.** Given a Paper read this morning and a new delivery time or a trip since, then its page still shows this morning's Edition. Given all four Papers are saved for today, then the shelf opens without a request, offline too.
- [x] **Being read.** Given the reader opens the shelf from the end of an Edition, then the framed page shows that Edition's main story, also when the next one has arrived.
- [x] **Quiet.** Given a Paper with no stories for the reader's delivery, then its page shows an older front page with its own date, or the name and description, and never one from the same day or later.
- [x] **Slow.** Given one Edition that does not answer, then after two seconds the other three pages are shown and that Paper shows its name and description.
- [x] **Left open.** Given a shelf left open overnight, when the reader comes back after their delivery time, then it shows the new day's pages.
- [x] **Fast.** On a fresh install, the median time from launch to the first story, including the tap, is no longer than before on the same day and simulator, and at most 5 s. `pnpm budget` passes; the app has about 14 KiB left, and the size of this change is measured in its pull request.

### Out

- The hourly run, `papers/shelf.json` and the database stay as they are.
- A front page for the reader's own Paper, which shows its name and description today.
- The shelf's words. "Printed this morning" is not true for a new reader before 06:30, who gets yesterday's paper with yesterday's date. That is so today as well, and new words need Deniz's approval.
- A shelf on screen at the moment of delivery: a tap then opens the new day's paper.

### Tenets

Selection and the order of the Papers are unchanged. On a first launch the phone asks for all four Papers, so the shelf's requests say nothing about the reader's choice. Later it skips the Papers it already has, which hints at no more than the chosen Paper's own download does (spec 007). As with any Edition, the hour in the file's address hints at the delivery hour (ADR 0008). No notification, badge or endless surface.

### Measured (24 Dec 2026)

- **App size.** 2,223 bytes more, 2.97 MiB of 3 before and after.
- **Data.** The four Editions for 05Z on 24 December are 15.5 KB together, compressed. The published shelf is 1.2 KB.
- **Launch to first story, including the tap.** On a fresh install on the simulator, five launches each on the same day: about 2.6 s, against 2.7 s before the change. A real iPhone and a slow connection have not been measured.
