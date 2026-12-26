# 004 — The reader's Edition: Front Page, Sections and the end

Status: Shipped (denwx/masthead#10, merged 18 Dec 2026)
Milestone: M1
Design: Front Page A (picture-led), signed off on the device: screenshots in docs/design/004-edition/, within docs/04-design-direction.md. They cover the Front Page, the Section index, a Section, a quiet Section, the end of the Edition and every state below, in day and night, at default and largest text (decisions 4–8). The prototype that drew them is on the unmerged branch `spike/004-edition-prototype`, a starting point for the build and never imported.

## Why
J2 is the daily read. The reader opens the app, sees today's Edition's front page, reads headlines and standfirsts, moves through the Sections and reaches an end: "That's the paper for today." Spec 003 builds that Edition as data, but the app still opens on a type specimen. This spec puts a real Edition on screen, assembled by `packages/core` from articles `services/ingest` fetched. It also settles the format an Edition travels in, so the delivery work later in M1 (scheduled builds, storage, CDN) has a contract to meet.

It needs nothing from the spec 002 measurement week. The Starter Paper definitions (which sources, Sections and budgets) still wait for those results, so this spec uses one provisional Paper for development, built from the seed catalogue's groupings (item 3).

## User stories
- As a reader, I want to open the app on today's Edition, so that I start reading in seconds.
- As a reader, I want the front page to look and read like a newspaper (masthead, date, lead story, secondary stories, Sections), so that the day's news has an order and a weight.
- As a reader, I want to move through the Sections and know where I am, so that I can read at my own pace.
- As a reader, I want the Edition to end, and to tell me when the next one comes, so that I can put it down.
- As a reader, I want a calm, honest message when there is nothing to show, the presses fail or I'm offline, so that I'm never left with a blank screen.

## What to build
1. **The Edition bundle** (`packages/core`): the JSON an Edition travels in. It holds the Edition from `assembleEdition` plus what the screen needs to print it:
   - the Paper's name, timezone, and its Sections' ids, names and order;
   - each source's display name;
   - the Edition's date and a format version.

   `parseEditionBundle(json)` checks a bundle and returns the Edition or a reason it is unusable, without throwing. It is pure and tested to 100% of branches, like the rest of core. Reasons stay in the bundle for "Why is this here?" in M2.
2. **`services/edition`**, created by this spec with one command: `pnpm edition --paper <id>` builds one bundle from the database (`INGEST_DATABASE_URL` or the local PGlite) with `assembleEdition`, and writes it to a file. Scheduling, storage and the CDN come with the delivery spec. Lint keeps analytics code out of `services/edition` (CLAUDE.md), with rule tests.
3. **A provisional Paper for development**: one Paper, "The Masthead Daily", with a Section for each Starter Paper grouping in the seed catalogue (News, World, Technology, Sport, Culture). Each source sits in its first grouping's Section. The budgets are 6, 6, 5, 5, 4, delivery is at 06:30, and the timezone is Europe/London. It lives in `services/edition` as data and is replaced by the real Starter Papers after spec 002.
4. **Getting the bundle to the app in development**: `pnpm edition:serve` serves the latest bundle on localhost, and the app reads it from `EXPO_PUBLIC_EDITION_URL`. Tests and the Maestro flow use a checked-in fixture bundle of made-up stories, like the spike's, so no publisher's text is stored in the repository (decision 1).
5. **Edition layout** (`packages/core`, as the spike recommended): `layoutEdition(bundle, options)` turns an Edition into the rows the screen draws. Same inputs, same rows, so a printed Edition never reshuffles. The rows are:
   - masthead and date, then, on the paper's own date, the opening line (spec 016, item 10);
   - the lead story;
   - the secondary stories, in as many columns as fit the paper and the text size (spec 016, item 6);
   - the daily corner (spec 016, item 11);
   - the Section index, with page numbers;
   - for each Section, a head and then its stories;
   - the end.

   A story's template follows what it has: an image makes a picture story, with its standfirst where usable; a usable standfirst alone makes a text story; neither makes a brief. A picture story without a usable standfirst is drawn as a brief with its image, as the designs show (screenshot 02, Culture). Tested to 100% of branches.
6. **The Edition screen** (`apps/reader`, replacing the type specimen as the home route; the specimen moves to a development-only route). It is one FlashList of the layout's rows, with components built in `packages/ui` from its tokens and drawn as the designs show:
   - Masthead with the Paper's name and the Edition's date, in the Paper's timezone.
   - Lead story, secondary story, picture story, text story and brief. Each story shows its headline, standfirst where usable, source name and image where there is one. Each story is one link element for VoiceOver.
   - Section index: tapping a Section moves to its head.
   - Section heads, each with a page number. Page 1 is the Front Page and each Section is a page ("Page 3 of 6").
   - An empty Section is still shown, with its own line in the paper's voice saying why it is empty: "Quiet day in Sport. Nothing from your sources since yesterday.", or, when its stories are on the Front Page, "Quiet day in Sport. Its one story today is on the front page." (decision 6).
   - The end of the Edition: a colophon reading "That's the paper for Monday, 14 December. Next edition 06:30." It takes its times from the bundle, in the Paper's timezone, and nothing follows it.
7. **Opening a story**: tapping a story opens the publisher's page in the in-app browser (`expo-web-browser`, a Safari view on iOS). Every seed source is link-only, so this is how its articles are read. The Article view with reader-friendly chrome and the tap-to-article budget is its own M1 spec (ADR 0002, condition 2; decision 2).
8. **Images** through `expo-image`, sized for their slot, with the paper colour behind them while they load. A story whose image fails to load keeps its layout and shows no broken image. Image licensing is still open (product spec §5), so builds with feed images stay internal until ADR 0003.
9. **Keeping the last Edition on the device**: the last bundle that parsed is saved on the device. Opening the app offline shows it, with a line saying so (decision 3). Images are not prefetched for offline yet.
10. **Checks**:
    - Jest and React Native Testing Library tests for every component and state;
    - a Maestro flow that opens the fixture Edition, moves through it with the Section index, and reaches the colophon;
    - `pnpm budget` stays under 3 MiB with the new dependencies (now 2.38 MiB);
    - fast flicks on the front page are profiled once in a Release build on the iPhone 18 Pro (ADR 0002, condition 5).

## Acceptance criteria
- [x] **Bundle.** Given an Edition from `assembleEdition`, when it is written as a bundle and parsed back, then the result is deep-equal. Given a bundle with a missing field, an unknown version or a story whose Section is not in the Paper, then `parseEditionBundle` returns a reason and no Edition.
- [x] **Command.** Given the local database after `pnpm ingest`, when `pnpm edition --paper masthead-daily` runs, then it writes a bundle that parses, with every Section of the provisional Paper. Given an unknown Paper id, then it exits non-zero and names the known ids.
- [x] **Boundary.** Given a file in `services/edition` that imports analytics code or `apps/`, when lint runs, then it fails, and rule tests prove it.
- [x] **Layout.** Given the same bundle and options, then `layoutEdition` returns the same rows. Given a story with an image and a usable standfirst, a story with only a standfirst and a story with neither, then they get the picture, text and brief templates. Given the largest text, then no row on a phone holds two stories.
- [x] **Front page.** Given the fixture Edition, when the app opens, then it shows the masthead with the Paper's name and the Edition's date, the opening line, the lead story, the secondary stories, the daily corner and the Section index, in that order.
- [x] **Sections.** Given the Section index, when a Section is tapped, then the screen moves to that Section's head, which shows its page number. Given a Section with no stories, then its head and its quiet-day line are shown.
- [x] **End.** Given the end of any Edition, then the colophon shows the Edition's date and the next delivery time in the Paper's timezone, and nothing follows it.
- [x] **Opening a story.** Given any story, when it is tapped, then the publisher's page opens in the in-app browser, and closing it returns to the same place in the Edition.
- [x] **Quiet day.** Given an Edition with a story count of 0, then the masthead, a quiet-day line and the colophon are shown, and no empty story slots.
- [x] **Error.** Given the bundle cannot be fetched or does not parse, and nothing is saved on the device, then the screen says so in the paper's voice ("The presses jammed." with "Today's paper didn't come through. It may take a moment to set right.") and a "Try again" button. The cause is logged, not swallowed.
- [x] **Offline.** Given a saved Edition and no network, when the app opens, then the saved Edition is shown with a line saying the reader is offline. Given no saved Edition and no network, then the screen says today's paper has not arrived yet.
- [x] **Loading.** Given the bundle is on its way, then the screen shows the paper colour and the masthead, with no spinner and no placeholder story shapes.
- [x] **Accessibility.** Given VoiceOver, then the order is masthead, date, opening line, lead story, secondary stories, daily corner, Section index, then each Section's head and stories, then the colophon. Each story is one stop that reads its headline and source. Given the largest accessibility text size, then nothing is clipped, every row holds one story, the masthead stays on one line, and every headline is larger than its story text and source line (decisions 5, 7, 8).
- [x] **Dark.** Given the night edition, then every element uses the night palette from `packages/ui`, with no colour set on a screen.
- [x] **Budget and speed.** `pnpm budget` passes under 3 MiB in CI. The front-page scroll hitch ratio of at most 1% is measured on TestFlight devices with MetricKit, through the diagnostics screen that comes with delivery (decision 9). Not yet measured: it comes with the delivery spec.
- [x] **Checks.** `pnpm check` and `pnpm e2e` pass, and `packages/core`'s bundle and layout code have 100% branch coverage.

## States
- **Loading:** paper colour and masthead; no spinner and no skeleton shapes.
- **Empty:** a quiet day shows the masthead, a quiet-day line and the colophon. An empty Section keeps its head and its own quiet-day line.
- **Error:** "The presses jammed." with a line explaining it and a "Try again" button, when nothing saved can be shown.
- **Offline:** the saved Edition with an offline line; without one, a line saying today's paper has not arrived yet.
- **Largest Dynamic Type:** single-column rows, display roles capped by their `maxScale`, story text and label roles capped at 2× (decisions 5 and 8), and no clipping.
- **Dark:** the night palette from tokens.
- **VoiceOver order:** as in the acceptance criteria.

## Out of scope
- Starter Papers and Pick your paper (J1): they wait for the spec 002 results.
- The Article view: reader mode, the shared-element transition and the tap-to-article budget (ADR 0002, condition 2).
- Delivery: scheduled builds, storing Editions in the database, the CDN, downloading at delivery time, prefetching images for offline, and the TestFlight diagnostics screen.
- "Why is this here?" (M2). The reasons travel in the bundle but are not shown.
- The iPad broadsheet layout (M4). On iPad and the web, the phone layout is centred at `articleMeasure`.
- Haptics at the end of the Edition, swipe between pages, and the "Make it yours" card.

## Tenet check
- **Does anything here use engagement for selection?** No. The app shows the Edition as `assembleEdition` built it and records nothing about what is read. Lint keeps analytics code out of `services/edition`.
- **Does it add a notification, badge or infinite surface?** No. The Edition ends with a colophon and nothing follows it. There are no badges and no notifications.
- **Does it delay the first story?** No. The home route is the Edition, and loading shows the masthead at once. Pick your paper comes with the Starter Papers.
- **Performance risk?**
  - Scrolling a long FlashList of mixed rows with images, so fast flicks are profiled on a device (ADR 0002, condition 5).
  - The new dependencies take the bundle towards 3 MiB; CI checks it.
- **Respect the publisher?** Headlines, standfirsts and images are shown as the feed gave them, each with its source's name, and the full story opens on the publisher's own page. The checked-in fixture is made up.
- **Private by design?** Nothing about reading is recorded or sent.

## Decisions (14 Dec 2026)
1. **Editions reach the app as a locally built bundle in development:** `pnpm edition` builds it from the ingest database and `pnpm edition:serve` serves it on localhost. Tests and the Maestro flow use a made-up fixture. The delivery spec replaces localhost with the CDN.
2. **Tapping a story opens the publisher's page in the in-app browser.** Every seed source is link-only. The Article view spec adds reader-friendly chrome and the tap-to-article budget.
3. **The last Edition that parsed is kept on the device**, so the offline state is real. Prefetching images for offline comes with delivery.
4. **Design first:** hi-fi designs for these screens and states come before building (docs/04-design-direction.md §8, step 3). The M0 spike is a starting point for them, not the reference. Front Page A (picture-led) was chosen on the HTML design board and signed off on the device; docs/design/004-edition/ is the reference.
5. **Story text stops growing at 2×.** `summary` gets `maxScale: 2`, like headlines, so a headline is never smaller than the text under it at the largest sizes. Article `body` and `caption` still follow Dynamic Type without a limit. The build updates `TypeRoles.test.ts` to match.
6. **An empty Section says why it is empty**: nothing arrived from its sources, or its stories are on the Front Page. Replaced by spec 016, item 2: an empty Section has no page, and one sentence above the end names those that got nothing.
7. **The masthead stays on one line**, shrinking to fit a long Paper name rather than wrapping: down to 0.65 of its default size, whatever the text size. (Before 26 Dec 2026 it was 0.75 of the size at the reader's text size, which cut "The Technology Ledger" at large text.)
8. **Label roles stop growing at 2×.** `dateline`, `sectionLabel`, `byline` and `credit` get `maxScale: 2`, so a source line never grows to headline size. Found on the device, where an uncapped source line reached about 40 pt.
9. **Scroll hitches are measured on TestFlight, not in this spec.** Instruments cannot record Animation Hitches on the simulator, so the hitch ratio is read with MetricKit on TestFlight devices, through the diagnostics screen ADR 0002 plans, which comes with the delivery spec. Here a Release build is checked by eye on the simulator.
