# Slowpaper

Called Masthead until 20 Dec 2026 (see docs/naming-ledger.md); the GitHub repository and the Supabase project keep that name.

Your own newspaper: a calm, finite daily edition built from the sources and subjects you choose.

Start here:
1. [Vision](docs/00-vision.md)
2. [Principles and tenets](docs/01-principles.md)
3. [Product spec](docs/02-product-spec.md)
4. [Architecture](docs/03-architecture.md)
5. [Design direction](docs/04-design-direction.md)
6. [Agentic development playbook](docs/05-agentic-development.md)

## Decisions
- [ADR 0001](docs/adr/0001-record-decisions.md) Record decisions as ADRs
- [ADR 0002](docs/adr/0002-use-expo-react-native.md) Expo client (accepted after the [M0 spike](docs/specs/000-m0-performance-spike.md); older iPhones checked through TestFlight)
- [ADR 0005](docs/adr/0005-edition-delivery.md) Deliver Editions from GitHub Actions to Supabase Storage (schedule amended by 0007 and 0008)
- [ADR 0006](docs/adr/0006-the-best-read.md) "The best read" is a tenet, and "Respect the publisher" is narrower
- [ADR 0007](docs/adr/0007-dispatch-workflows-from-supabase.md) Start the scheduled workflows from Supabase pg_cron (amended by 0008)
- [ADR 0008](docs/adr/0008-hourly-editions.md) Hourly Editions from one hourly run
- [ADR 0009](docs/adr/0009-warmth-and-making-your-own-paper.md) The paper may have character, and making your own may take longer
- [ADR 0010](docs/adr/0010-suggested-news-sites.md) The app may suggest news sites that we haven't cleared

## Prerequisites
- **Xcode** (latest, from the App Store), then `sudo xcode-select -s /Applications/Xcode.app` and open it once to install the iOS simulator. Needed for simulator, Instruments and builds.
- **Node.js 24** (the version in `.nvmrc`), **pnpm 11**, **watchman** (`brew install watchman`), **CocoaPods** (`brew install cocoapods`).
- **Maestro** for end-to-end flows: `brew tap mobile-dev-inc/tap`, `brew trust --formula mobile-dev-inc/tap/maestro`, then `brew install mobile-dev-inc/tap/maestro`. Use the full name: plain `brew install maestro` installs an unrelated app.
- A physical iPhone (and an iPad) for performance measurements. Older iPhones are covered by TestFlight testers (ADR 0002).
- A paid Apple Developer Program membership and an Expo account before the first TestFlight build (the free team cannot upload to TestFlight).

## Getting started
```bash
pnpm install
pnpm check        # typecheck, lint and test every package, and test the merge rules
pnpm reader:ios   # build the reader and open it on the iOS simulator
```
The reader opens on a page that prints a paper of your own, with the shelf of Starter Papers one tap away, and from then on in the paper you read last. A development build shows every type role from `packages/ui` at `slowpaper://specimen`. `pnpm reader:web` runs it in a browser, `pnpm budget` checks the iOS bundle size, and `pnpm e2e` runs the Maestro flows against a simulator build.

To try the web reader as a website that keeps its paper and opens offline (spec 025), from `apps/reader`:
```bash
EXPO_PUBLIC_EDITIONS_URL=<the address in eas.json> npx expo export --platform web --output-dir dist
node web/offline.js dist   # adds the worker that keeps the app's files in the browser
python3 -m http.server 8092 --bind localhost --directory dist
```

After a new export, close every tab with Slowpaper before you open it again: until then the browser keeps showing the old one.

The Slowpaper button for Chrome and Edge parks the page you're on, and lets that website read the sites you follow. Put it in a folder with `node button/build.js /tmp/slowpaper-button`. Then open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and pick that folder. It works only at `http://localhost:8092`.

If `pod install` fails with `Unicode Normalization not appropriate for ASCII-8BIT`, the shell isn't using UTF-8: run `export LANG=en_US.UTF-8` first.

## Measurement database (spec 002)
`pnpm ingest` and `pnpm feed-report` use a local database in `services/ingest/.pglite` unless `INGEST_DATABASE_URL` is set. The measurement week writes to a hosted Postgres instead:

1. Create a Supabase project; the free tier is enough.
2. Under **Connect**, copy the **Session pooler** connection string. The direct connection is IPv6-only, and GitHub's hosted runners have no IPv6.
3. Save it as the repository secret `INGEST_DATABASE_URL` (Settings → Secrets and variables → Actions).
4. Start the week from Actions → **Hourly run** → Run workflow, or `gh workflow run hourly.yml`. After that, Supabase starts it at 7 minutes past every hour (see "Delivery", step 4). Each run ingests, then delivers (spec 010).
5. Read the results without leaving the connection string in your shell history:
   ```bash
   read -rs INGEST_DATABASE_URL && export INGEST_DATABASE_URL && pnpm feed-report
   ```

## Delivery (specs 005 and 010)
Delivery is on. The **Hourly run** ingests into the `masthead` Supabase project's database (Frankfurt), then publishes each Starter Paper's Edition for the hour to the public `editions` bucket, at `papers/<paper>/hours/<YYYY-MM-DDTHH>Z.json` and `papers/<paper>/latest.json`, then the hour's story pool at `papers/pool/hours/…` and `papers/pool/latest.json`, from which the app prints the reader's own Paper (spec 009), then the shelf at `papers/shelf.json` (spec 007). The news sites we suggest per country are at `papers/site-lists.json`, written when they change (spec 022). The first hourly Edition from each Paper's own delivery hour is also kept at its dated path, `papers/<paper>/editions/<date>.json`. For each hourly Edition and pool, `papers/full-texts/<YYYY-MM-DDTHH>Z-<paper>.json` holds the full texts of its stories whose licence allows them (spec 014); `papers/full-text-sources.json` lists those sources, and when one leaves the list the next run deletes every file of full texts. Hourly Editions are deleted after 7 days and pools after 2, with their texts. The phone fetches the hour that starts an hour before the reader's delivery time (ADR 0008), and when that hour was missed, the latest or one of the six hours before it (spec 010, item 4). GitHub ran scheduled workflows only every few hours, so pg_cron in the Supabase project starts the Hourly run at 7 minutes past every hour (ADR 0007). **Deliver Editions (fallback)** runs on GitHub's own schedule at 50 minutes past the hour: it builds nothing for an hour already published, and raises the late alarm when dispatching has stopped. A run fails when an hour's Edition or pool is missing, failed, or published more than 30 minutes after the hour, when an hour before it was never published, and when more than half of the sources gave nothing. The TestFlight and production profiles in `apps/reader/eas.json` set `EXPO_PUBLIC_EDITIONS_URL` to that bucket's address, and the app reads both under it. Without the Supabase variables, `pnpm edition:deliver` publishes to a local folder (`services/edition/.editions`). Locally, the app opens the hour before its delivery time, so deliver that hour first, for example `pnpm edition:deliver --at 2026-12-20T04:05:00Z` for 06:30 in Amsterdam.

To set it up again, for example in a new project:

1. In the Supabase project, create a **public** Storage bucket, for example `editions`.
2. Add the repository secrets: `INGEST_DATABASE_URL` (the **Session pooler** connection string, see "Measurement database"), `SUPABASE_URL` (Project Settings → API), `EDITION_BUCKET` (the bucket's name) and `SUPABASE_SERVICE_ROLE_KEY` (the service role key, which can write to the bucket).
3. Turn on the **Hourly run** and **Deliver Editions (fallback)** workflows (Actions → the workflow → Enable). The Hourly run migrates the database first.
4. Start the workflows on time from Supabase:
   1. On GitHub, create a fine-grained personal access token (Settings → Developer settings → Fine-grained tokens): resource owner `denwz`, only the `masthead` repository, repository permission **Actions: Read and write**. Give it an expiry and note the date.
   2. In the Supabase project, open **Vault** (Integrations → Vault), add a secret named `github_dispatch_token`, and paste the token there. It belongs nowhere else.
   3. Run `packages/db/supabase/dispatch.sql` in the project's SQL editor. Running it again is safe.
   4. Check it in the SQL editor after 7 minutes past the next hour. Each dispatch GitHub accepted has status 204:
      ```sql
      select created, status_code, content from net._http_response order by created desc limit 10;
      select jobname, schedule, active from cron.job;
      ```
   When the token expires, dispatching stops and Deliver Editions (fallback) publishes on GitHub's schedule, late, which raises the alarm; ingest stops until the token is replaced. Make a new token and replace the Vault secret's value.
5. Point `EXPO_PUBLIC_EDITIONS_URL` in `apps/reader/eas.json` at `https://<project>.supabase.co/storage/v1/object/public/<bucket>`.

TestFlight also needs a paid Apple Developer Program membership and an Expo account: `eas build --profile testflight`, then `eas submit --profile testflight`. `eas build --profile own-devices` makes a build that only iPhones and iPads registered with Apple for this account can install; it is the only one that reads whole stories from their publishers' pages (spec 024).

## Reading a stack trace from a release build
Release builds, TestFlight's included, leave Hermes debug info and function names out of the app, so a JavaScript stack trace gives positions such as `function-name-stripped@1:1155665` instead of names, files and lines. The build's source map turns them back.

- **Where the map is.** Every Release build writes `apps/reader/ios/main.jsbundle.map` (`apps/reader/plugins/withReleaseSourceMap.js`), and a local build overwrites the last one. EAS keeps it with the build, under the build's artifacts on expo.dev. Expo doesn't say for how long, so when a build goes to testers or readers, attach its map to the GitHub release for its tag.
- **Use the map of that exact build.** Another build's map gives a wrong file and line without a warning. If the map is lost, build the same commit again with the same profile: two local builds of one commit gave identical bundles and maps.
- **Read the trace.** Save the stack's lines in `stack.txt`, then:
  ```bash
  pnpm dlx metro-symbolicate@0.88.1 main.jsbundle.map < stack.txt
  ```

**After an Expo or React Native update, and on each TestFlight build,** check that the names are still left out. `pnpm budget` can't notice, because it calls the compiler its own way. This gives 1 or more when they are, and 0 when they aren't:
```bash
unzip -p build.ipa 'Payload/*.app/main.jsbundle' | grep -c function-name-stripped
```

iOS writes the JavaScript error and its stack to the device log (Console, with the iPhone connected). On the simulator, the full stack was in the line "*** Terminating app due to uncaught exception", not in "Unhandled JS Exception". For an error thrown while a page is drawn, that line was cut at about 1,000 characters, so it led to the page but not to the line that threw. In a crash forced on the simulator, Apple's crash report held neither.

