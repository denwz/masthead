# 005 — Edition delivery

Status: Building
Milestone: M1
Design: no new screen for readers, and no design round. A late paper adds one line above the Edition, drawn like spec 004's offline line (decision 5). The diagnostics screen is for TestFlight testers only and is built from `packages/ui` tokens (decision 6).

## Why
J2 starts with today's Edition already on the phone. Spec 004 put the Edition on screen, but it is built by hand with `pnpm edition` and served from a laptop on localhost. Readers of M1's internal TestFlight need their paper built on time every morning and downloaded before they open the app, with its images, so it reads on a plane (product spec §3).

The product spec sets the target: "Built and pushed to device before the reader's delivery time, 99% of days" (§7). Architecture names delivery-on-time as the core service-level objective (docs/03-architecture.md §3).

The spec also brings the TestFlight diagnostics screen. Two things wait on it:
- ADR 0002, condition 1: older iPhones are measured through TestFlight;
- spec 004, decision 9: the scroll hitch ratio is measured on TestFlight devices with MetricKit.

## User stories
- As a reader, I want today's Edition to be on my phone when I wake up, so that it opens at once, even with no signal.
- As a reader, I want its pictures to be there offline too, so that the paper I read on a plane is the paper I'd read at home.
- As a reader, I want to be told plainly when today's paper is late, so that I know I'm reading yesterday's and that today's is coming.
- As a TestFlight tester, I want to read my phone's scroll, launch and hang figures on one screen, so that I can send them as a screenshot.
- As the team, we want to know when an Edition misses its delivery time, so that a late paper is a bug we fix, not one we hear about from readers.

## What to build
1. **Scheduled builds** (`services/edition`): a new command, `pnpm edition:deliver`.
   - It builds every Paper whose build time has passed today, in that Paper's own timezone, and which has no Edition for today yet. The build time is 60 minutes before the delivery time (decision 3).
   - Each Edition is built with the Paper's previous published Edition, so stories already printed are not printed again (spec 003, item 9).
   - It is safe to run again: it builds only what is missing. A run that was skipped or started late catches up on its next run.
   - An Edition that is already published is never rebuilt or overwritten (product spec §1: immutable once printed).
   - It runs as a GitHub Actions workflow, started every 15 minutes from 04:00 to 07:45 UTC by pg_cron in the Supabase project (decision 1, ADR 0007). In M1 the Papers are the provisional "The Masthead Daily", and then the Starter Papers. Each reader's own Paper comes in M2.
2. **Ingest keeps running.** The hourly ingest workflow stays on after the spec 002 measurement week, so every build has fresh articles. It writes to the same hosted database the builds read.
3. **Storing and serving bundles.** Each Edition is published to a public Supabase Storage bucket, served through its CDN (decision 2), as two objects:
   - `papers/<paper>/editions/<date>.json`: never changes, cached for a year;
   - `papers/<paper>/latest.json`: a copy of the newest Edition, cached for 60 seconds. The app reads this one.

   A new `edition` table in `packages/db` records each published Edition: its Paper, date, cutoff, build time, publish time and storage path. Those times give the on-time rate.

   Storage sits behind a small interface, as the saved Edition does in the app. A local-folder version serves tests and development: `pnpm edition:serve` keeps working, and the local database is unchanged.
4. **Late Editions raise an alarm.** If a Paper's delivery time has passed and no Edition was published for today, the deliver run fails and names the Paper and date. A run that publishes an Edition after its delivery time also fails, naming the Paper, the date and the minutes late; later runs that day pass. GitHub, or the worker's host, reports the failure.
5. **Downloading in the background** (`apps/reader`): after the delivery time, the app downloads today's Edition in the background, saves it, and prefetches its images (item 6).
   - It uses a background task (`expo-background-task`, iOS BGTaskScheduler). iOS decides when the task runs, so the download is not guaranteed before the reader wakes. That is enough for M1 (decision 4).
   - Opening the app still fetches, as in spec 004. A background download only means the reader waits for nothing.
   - The app has no account and sends no identifier. It asks for the Paper's `latest.json` and nothing else (tenet 9).
6. **Images for offline.** When an Edition is saved, its images are prefetched into the device's disk cache with `expo-image`.
   - The prefetch never competes with scrolling: it starts after the first frame, a few images at a time.
   - Offline, a prefetched image shows. An image that failed to prefetch shows the paper-coloured well, as in spec 004.
   - Images still come from the publishers' own hosts (decision 7). Nothing is copied to our storage until ADR 0003 settles image licensing.
7. **A late paper.** When the reader is online after the delivery time but `latest.json` is still yesterday's Edition, the app shows yesterday's Edition with a line saying so. It then looks again on foreground and every 30 seconds, as the "hasn't arrived" state does (spec 004). The line's copy is in the paper's voice and lives in `Words.ts`, for example "Today's paper is running late. This is the paper for Monday, 14 December."
8. **The TestFlight diagnostics screen** (ADR 0002, condition 1):
   - **The module.** A small Expo module in Swift subscribes to MetricKit and keeps the most recent payloads on the phone.
   - **What it shows:** the scroll hitch time ratio (`MXAnimationMetric`), launch times (`MXAppLaunchMetric`) and hang time (`MXAppResponsivenessMetric`). Each comes with the dates it covers, the app version and the device model.
   - **Readings stay on the phone.** Testers send a screenshot. Nothing is uploaded (tenet 9).
   - **Which builds have it.** Only builds with the TestFlight profile include the screen. App Store builds leave it out, like the development-only type specimen. Testers open it with a long press on the masthead (decision 6).
   - **Tap-to-article times** join the screen with the Article view spec, which brings that timer (ADR 0002, condition 2).
9. **TestFlight builds.**
   - **Profiles.** `eas.json` gets `development`, `testflight` and `production` profiles. Each sets `EXPO_PUBLIC_EDITION_URL` to the Paper's `latest.json` on the CDN.
   - **First build.** One internal TestFlight build is uploaded with EAS Submit.
   - **What it needs from you.** A paid Apple Developer Program membership and an Expo account. You create both and enter their credentials yourself. Neither exists yet, so the upload waits for them; the profiles and the diagnostics screen are built anyway (decision 8).
10. **ADR 0005** records where builds run and where bundles are stored and served (decisions 1 and 2). It follows the backend ADR 0004 that spec 002 writes.
11. **Checks:**
    - `services/edition` is tested with `node --test` on PGlite, with the local-folder storage and a fixed clock: build times across daylight-saving changes, catching up, never overwriting, and the late alarm.
    - The app's download, prefetch and late logic is tested with Jest.
    - The background task is triggered once by hand on the simulator.
    - A Maestro flow covers the late line, using a fixture `latest.json` from yesterday.
    - `pnpm budget` stays under 3 MiB (now 2.70 MiB).

## Acceptance criteria
- [ ] **Build time.** Given a Paper delivered at 06:30 Europe/London with a 60-minute lead, when `pnpm edition:deliver` runs at 05:29 local time, then it builds nothing. When it runs at 05:30 or later, then it builds today's Edition. The same holds on the days the clocks change in March and October.
- [ ] **Catching up.** Given no run between 05:30 and 06:10, when a run starts at 06:10, then today's Edition is built and published in that run.
- [ ] **Immutable.** Given today's Edition is published, when `pnpm edition:deliver` runs again, then nothing is rebuilt, the stored bundle is byte-for-byte unchanged, and the `edition` row is unchanged.
- [ ] **No repeats.** Given yesterday's published Edition, when today's is built, then it is built with yesterday's as the previous Edition, so the build window starts at yesterday's cutoff.
- [ ] **Publishing.** Given a built Edition, then `papers/<paper>/editions/<date>.json` and `papers/<paper>/latest.json` both parse with `parseEditionBundle`. The dated object is served with `Cache-Control: public, max-age=31536000, immutable` (a day since spec 015, so that a withdrawn source leaves the caches) and `latest.json` with `max-age=60`. The `edition` row records the build and publish times.
- [ ] **Late alarm.** Given a Paper whose delivery time has passed with no Edition for today, when the deliver run ends, then it exits non-zero and names the Paper and the date. Given a run that publishes today's Edition after the delivery time, then it exits non-zero and names the Paper, the date and the minutes late, and the next run exits zero.
- [ ] **Boundary.** `services/edition` still imports no analytics code, and lint proves it (spec 004).
- [ ] **Background download.** Given an Edition published after the saved one, when the background task runs after the delivery time, then the new Edition is saved and its images are prefetched. When the app then opens, it shows that Edition with no loading state.
- [ ] **Offline images.** Given an Edition whose images were prefetched, when the app opens with no network, then every prefetched image shows. An image that failed to prefetch shows the paper-coloured well, and the layout does not move.
- [ ] **No jank.** Given the prefetch is running, when the reader scrolls the front page, then the scroll stays as smooth as without it. Checked by eye on a Release build, and by the hitch ratio on TestFlight.
- [ ] **Late paper.** Given the reader is online after the delivery time and `latest.json` is yesterday's Edition, when the app opens, then yesterday's Edition is shown with the late line naming its date. When today's is published and the app comes to the foreground, or 30 seconds pass, then today's replaces it.
- [ ] **Private.** Given any request the app makes for an Edition or image, then it carries no account, device or reader identifier, no cookie, and no query string of ours. A cookie the answer sets is not put in the cookie store. Its text can stay in iOS's saved copy of a downloaded paper.
- [ ] **Diagnostics.** Given a `testflight`-profile build on a device, with MetricKit payloads from Xcode's "Simulate MetricKit Payloads", when the tester opens the diagnostics screen, then it shows:
  - the scroll hitch time ratio;
  - the launch times and hang time;
  - the dates the readings cover;
  - the app version and device model.

  Given no payload yet, then it says that iOS delivers readings about once a day. Given an App Store (`production`) build, then the screen and its way in are absent.
- [ ] **TestFlight.** Given the `testflight` profile, when it is built with EAS and submitted, then internal testers can install it, and it opens on the Edition from the CDN. This criterion waits for the Apple Developer Program membership (decision 8).
- [ ] **Checks.** `pnpm check`, `pnpm e2e` and `pnpm budget` pass, and ADR 0005 is written.

## States
- **Loading:** as spec 004: the paper colour and the masthead. A background download shows nothing.
- **Empty:** a quiet day is still an Edition and is delivered like any other. The diagnostics screen with no readings says when to expect them.
- **Error:** a build that fails is retried on the next run. If the delivery time passes first, the late alarm fires. In the app, spec 004's "The presses jammed" state is unchanged.
- **Offline:** the saved Edition with its prefetched images. Spec 004's offline lines are unchanged.
- **Late:** yesterday's Edition with the late line, while the app looks again (item 7).
- **Largest Dynamic Type:** the late line wraps like the offline line. The diagnostics screen uses `packages/ui` roles and nothing on it is clipped.
- **Dark:** the late line and the diagnostics screen use the night palette from tokens.
- **VoiceOver order:** the late line is read straight after the date, as the offline line is. On the diagnostics screen, each reading is read with its label and the dates it covers.

## Out of scope
- Each reader's own Paper, built from their own settings (M2). M1 builds the provisional Paper and then the Starter Papers.
- Starter Papers and Pick your paper (J1): they still wait for the spec 002 results.
- A morning notification. Notifications are opt-in, one a day at most (tenet 3), and get their own spec.
- Silent push to wake the app for its download (decision 4).
- Resizing or proxying images, and copying them to our storage: these wait for ADR 0003.
- Back Issues and keeping more than one Edition on the phone.
- Sentry and the wider observability stack.
- The Article view and its tap-to-article timer.
- Web delivery: the web reader still fetches on open, with no background task or prefetch.

## Tenet check
- **Does anything here use engagement for selection?** No. The builds use the Paper, the articles and the clock, and `services/edition` still cannot import analytics code. The diagnostics readings stay on the tester's phone and never reach any server, let alone the edition builder.
- **Does it add a notification, badge or infinite surface?** No. The background download is silent and shows nothing. The late line is one line and goes away when today's paper arrives. A morning notification is out of scope.
- **Does it delay the first story?** It shortens it: the Edition is on the phone before the app opens. A first launch with nothing saved fetches on open, as spec 004 does.
- **Performance risk?**
  - Prefetching images while the reader scrolls, so it starts after the first frame, a few images at a time, and is checked on a Release build and on TestFlight.
  - A new native module and `expo-background-task` add to the bundle, which CI checks (2.70 of 3 MiB now).
  - Delivery-on-time depends on the scheduler. GitHub started this repository's scheduled runs every 3.5 to 5.5 hours, so pg_cron in the Supabase project starts them instead (decision 1). The lead time and catching up absorb a late run, and the late alarm shows when they don't.
- **Respect the publisher?** Bundles carry only what spec 004's do. Images are cached on the reader's phone the way a browser would cache them, and never copied to our storage before ADR 0003.
- **Private by design?** The app asks for a public file and sends no identifier. The CDN sees an IP address and the Paper's id, and nothing more. The diagnostics readings are read by a person from a screenshot.

## Open questions
None.

## Decisions (18 Dec 2026)
1. **Builds run on GitHub Actions, started by pg_cron in the Supabase project** (changed 19 Dec 2026, ADR 0007). GitHub's own schedule ran the workflow every 3.5 to 5.5 hours, and the 19 December Edition was published 22 minutes late. pg_cron calls `workflow_dispatch` for `pnpm edition:deliver` every 15 minutes from 04:00 to 07:45 UTC, and for the hourly ingest at 7 past each hour. GitHub's schedule stays as a fallback at 05:50, 06:50 and 07:50 UTC. Catching up and the late alarm cover late or skipped runs. A worker with a pg-boss queue (docs/03-architecture.md §3) waits for per-reader Papers in M2.
2. **Bundles are stored in Supabase Storage**, a public bucket served through its CDN, in the same project as the database. The upload key is a repository secret you add.
3. **Editions are built 60 minutes before delivery**: 05:30 for a 06:30 delivery.
4. **iOS's background task is enough for M1.** The app downloads with BGTaskScheduler and still fetches on open. Silent push is considered again only if TestFlight shows Editions arriving after readers open the app.
5. **A late paper is one line, in the offline line's style**, above yesterday's Edition, with no design round.
6. **Testers open the diagnostics screen with a long press on the masthead**, in `testflight` builds only. It is built from `packages/ui` tokens, with no design round, because only testers see it.
7. **Images come from the publishers' own hosts**, prefetched into the phone's cache. Nothing is proxied, resized or copied to our storage until ADR 0003.
8. **There is no Apple Developer Program membership or Expo account yet.** The EAS profiles and the diagnostics screen are built and tried on a device signed with the free team. The TestFlight upload criterion waits until the membership exists.
9. **The spec is built against the local database and folder storage first**, and switched on once the hosted Supabase project and its secrets exist. The measurement week waits on the same setup. This was the recommended default, not asked separately.
