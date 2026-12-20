# Slowpaper

Codename **Masthead**: it stays in package names (`@masthead/*`), the bundle ID and the deep-link scheme. See docs/naming-ledger.md.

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

## Prerequisites
- **Xcode** (latest, from the App Store), then `sudo xcode-select -s /Applications/Xcode.app` and open it once to install the iOS simulator. Needed for simulator, Instruments and builds.
- **Node.js 24** (the version in `.nvmrc`), **pnpm 11**, **watchman** (`brew install watchman`), **CocoaPods** (`brew install cocoapods`).
- **Maestro** for end-to-end flows: `brew tap mobile-dev-inc/tap`, `brew trust --formula mobile-dev-inc/tap/maestro`, then `brew install mobile-dev-inc/tap/maestro`. Use the full name: plain `brew install maestro` installs an unrelated app.
- A physical iPhone (and an iPad) for performance measurements. Older iPhones are covered by TestFlight testers (ADR 0002).
- A paid Apple Developer Program membership and an Expo account before the first TestFlight build (the free team cannot upload to TestFlight).

## Getting started
```bash
pnpm install
pnpm check        # typecheck, lint and test every package
pnpm reader:ios   # build the reader and open it on the iOS simulator
```
The reader opens on the type specimen, every type role from `packages/ui`, until M1's edition replaces it. `pnpm reader:web` runs it in a browser, `pnpm budget` checks the iOS bundle size, and `pnpm e2e` runs the Maestro flows against a simulator build.

If `pod install` fails with `Unicode Normalization not appropriate for ASCII-8BIT`, the shell isn't using UTF-8: run `export LANG=en_US.UTF-8` first.

## Measurement database (spec 002)
`pnpm ingest` and `pnpm feed-report` use a local database in `services/ingest/.pglite` unless `INGEST_DATABASE_URL` is set. The measurement week writes to a hosted Postgres instead:

1. Create a Supabase project; the free tier is enough.
2. Under **Connect**, copy the **Session pooler** connection string. The direct connection is IPv6-only, and GitHub's hosted runners have no IPv6.
3. Save it as the repository secret `INGEST_DATABASE_URL` (Settings → Secrets and variables → Actions).
4. Start the week from Actions → **Hourly ingest** → Run workflow, or `gh workflow run ingest.yml`. After that, Supabase starts it at 7 minutes past every hour (see "Delivery", step 4).
5. Read the results without leaving the connection string in your shell history:
   ```bash
   read -rs INGEST_DATABASE_URL && export INGEST_DATABASE_URL && pnpm feed-report
   ```

## Delivery (spec 005)
Delivery is on. **Deliver Editions** runs every 15 minutes from 04:00 to 07:45 UTC and publishes to the public `editions` bucket of the `masthead` Supabase project (Frankfurt). **Hourly ingest** fills the same project's database. GitHub ran their schedules only every few hours, so pg_cron in the Supabase project starts both workflows instead (ADR 0007). Each run publishes every Starter Paper's Edition at `papers/<paper>/latest.json` and its dated path, then the day's story pool at `papers/pool/latest.json` and `papers/pool/editions/<date>.json`, from which the app prints the reader's own Paper (spec 009), then the shelf at `papers/shelf.json` (spec 007). The TestFlight and production profiles in `apps/reader/eas.json` set `EXPO_PUBLIC_EDITIONS_URL` to that bucket's address, and the app reads both under it. Without the Supabase variables, `pnpm edition:deliver` publishes to a local folder (`services/edition/.editions`).

To set it up again, for example in a new project:

1. In the Supabase project, create a **public** Storage bucket, for example `editions`.
2. Add the repository secrets: `INGEST_DATABASE_URL` (the **Session pooler** connection string, see "Measurement database"), `SUPABASE_URL` (Project Settings → API), `EDITION_BUCKET` (the bucket's name) and `SUPABASE_SERVICE_ROLE_KEY` (the service role key, which can write to the bucket).
3. Turn on the **Hourly ingest** and **Deliver Editions** workflows (Actions → the workflow → Enable). Each run migrates the database first.
4. Start the workflows on time from Supabase:
   1. On GitHub, create a fine-grained personal access token (Settings → Developer settings → Fine-grained tokens): resource owner `denwz`, only the `masthead` repository, repository permission **Actions: Read and write**. Give it an expiry and note the date.
   2. In the Supabase project, open **Vault** (Integrations → Vault), add a secret named `github_dispatch_token`, and paste the token there. It belongs nowhere else.
   3. Run `packages/db/supabase/dispatch.sql` in the project's SQL editor. Running it again is safe.
   4. Check it in the SQL editor after the next quarter hour. Each dispatch GitHub accepted has status 204:
      ```sql
      select created, status_code, content from net._http_response order by created desc limit 10;
      select jobname, schedule, active from cron.job;
      ```
   When the token expires, dispatching stops and Deliver Editions falls back to GitHub's schedule, whose runs raise the late alarm. Make a new token and replace the Vault secret's value.
5. Point `EXPO_PUBLIC_EDITIONS_URL` in `apps/reader/eas.json` at `https://<project>.supabase.co/storage/v1/object/public/<bucket>`.

TestFlight also needs a paid Apple Developer Program membership and an Expo account: `eas build --profile testflight`, then `eas submit --profile testflight`.

