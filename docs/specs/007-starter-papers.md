# 007 — Starter Papers and Pick your paper

Status: Shipped (denwz/masthead#22, merged 19 Dec 2026)
Milestone: M1
Design: signed off on 19 Dec 2026 (decision 7): direction B, the Newsstand, in docs/design/007-shelf/. Screenshots of every state, in light and dark, at default and largest text, drawn on the iPhone 18 Pro simulator from the real Edition of 19 Dec, with each Paper's stories taken from a Section of The Masthead Daily. The three directions of the round are there too (`round-*.png`). The prototype is on the unmerged branch `spike/007-shelf-prototype`, a reference and never imported.

## Why
J1 is "first launch to first story in 5 seconds": the app opens on **Pick your paper**, a shelf of Starter Papers drawn as mini front pages, and one tap opens today's Edition of that Paper (docs/02-product-spec.md §2). M1 lists Starter Papers as one of its outcomes (§9).

Today there is one provisional Paper, "The Masthead Daily", built from all five groupings in the seed catalogue (spec 004, item 3). Specs 003 to 006 left the real Starter Papers until the spec 002 results. Those results are not written: the measurement week has had a handful of passes, because GitHub runs the hourly schedule every few hours. This spec goes ahead on the licence-reviewed catalogue, and the results may trim it later (decision 1).

This spec defines the Starter Papers on the reviewed catalogue, delivers each one through the spec 005 pipeline, and gives the reader the shelf to pick one, remember it, and change it later.

## User stories
- As a first-time reader, I want to see a few real front pages and pick one with a tap, so that I'm reading within seconds, with no account and no questions.
- As a reader, I want the app to open on my Paper from then on, so that the shelf is a first-launch step, not a daily one.
- As a reader, I want to try another Paper when I've finished mine, so that I can find the one that suits me.
- As the team, we want each Starter Paper built and delivered like The Masthead Daily, so that nothing about delivery changes per Paper.

## What to build
1. **Starter Paper definitions** live in `packages/core`, as data with no I/O, so that the edition builder and the app read the same list. Each has:
   - an id, a name and a one-line description for the shelf;
   - its Sections, each with a budget and the ids of the sources that feed it. A source may feed more than one Starter Paper, but only one Section in each;
   - the sources whose stories count for less, if any (decision 18). Every other source has normal trust;
   - a delivery time and timezone: 06:30 in Europe/London for all of them in M1 (decision 5).

   Four Starter Papers, from the seed catalogue's groupings (decisions 2, 3, 13 and 14):

   | Paper | Sections and their sources |
   |---|---|
   | **The Morning Brief** | News (GOV.UK, the Commons and Lords Libraries, The Conversation UK and US), World (Global Voices, The Conversation Global, Canada and Africa), AI (Epoch AI, The Conversation's AI topic), Science and technology (EFF, The Conversation Science + Technology, UK Parliament POST, NCSC, Futurity), Culture (Library of Congress, The Public Domain Review, Wellcome Collection, the US National Archives' Today's Document), Sport (The Conversation Global and US sport, DCMS) |
   | **The World Desk** | Governments (FCDO, Council of the EU, the Commons and Lords Libraries), Around the world (Global Voices, Mongabay, The Conversation Global) |
   | **The Technology Ledger** | Space (NASA, ESO, NSF NOIRLab), Science (NSF, Futurity, The Conversation Science + Technology, UK Parliament POST), Digital rights and security (EFF, Wikimedia, NIST, NCSC) |
   | **The Culture Review** | Arts (The Conversation Arts + Culture, Global Voices arts and culture, DCMS), Archives (Library of Congress main blog and Folklife Today, The Public Domain Review, Wellcome Collection, the US National Archives' Today's Document) |

   The Sports Pages is left out: its four sources are research about sport and a government department, not sport news. They feed The Morning Brief's Sport Section instead (decision 2).
2. **Delivery builds every Starter Paper.** `pnpm edition:deliver` builds and publishes each Starter Paper exactly as it does The Masthead Daily today, at `papers/<id>/latest.json` and its dated path. Catching up and the late alarm work per Paper. The spec 005 pipeline is otherwise unchanged.
3. **The shelf file.** After publishing, the deliver run writes `papers/shelf.json`: for each Starter Paper, in the order of the definitions, its id, name, the date of its latest Edition with stories, and from that Edition the lead story's headline, standfirst, source and image URL, and the next two stories' headlines. It is built from the bundles just published, so the shelf shows the same lead the Edition opens with. Since spec 010's "The shelf shows the paper you'll open", the app draws each page from the Edition a tap opens, and asks for this file only when a Paper is quiet. A Paper with no stories today keeps its last front page that had some, with that date (decision 11).
4. **Pick your paper** (`apps/reader`). On first launch, with no Paper chosen, the app opens on the shelf (since spec 021, step 6, on a page that prints a paper of the reader’s own, with the shelf one tap away):
   - the heading "Pick your paper" and one line: "Four papers, printed this morning. Pick one to start; you can change it at the end of any edition.";
   - the Starter Papers in the definitions' order, never by popularity (tenet 1), as tall mini front pages side by side, swiped across, with the next one showing at the edge (decision 7). Each page has its name in the masthead face, the date, a heavy rule, the lead picture where there is one, the lead headline (up to 4 lines), the standfirst (up to 3) where the Edition prints one, the lead's source, credited as the Edition credits it (tenet 8), and the next two headlines in two columns;
   - under the pages, the shown Paper's description and "1 of 4". Where two pages fit side by side, as on an iPad on its side, each has its own description under it instead (decision 16);
   - nothing else: no account, no permissions, no onboarding carousel (J1, step 3).

   One tap saves the choice and opens that Paper's Edition, through the spec 004 screen and its loading state.
5. **The chosen Paper is remembered on the phone.** It is kept on the phone, in its own backups, and never sent to us, except as the path of the Edition the app downloads. From then on the app opens on the chosen Paper's Edition (J2), and the background download (spec 005, item 5) fetches that Paper.
6. **Changing Paper.** At the end of the Edition, under the colophon, a quiet link: "Read another paper" (decision 4). The masthead at the top does not open the shelf. It opens the shelf headed "Read another paper", with the current Paper's name above it as the way back, and the current Paper's page framed in the accent colour with "You’re reading this one" under it (decision 10). Choosing another replaces the remembered Paper and opens its Edition. Going back leaves the choice as it was. Each Paper's saved Edition is kept apart, so switching back works offline.
7. **The app finds Editions by Paper.** `EXPO_PUBLIC_EDITION_URL` becomes a base address, `EXPO_PUBLIC_EDITIONS_URL`, and the app reads `papers/<id>/latest.json` and `papers/shelf.json` under it. Without it, development builds print the fixture Edition, which is The Morning Brief's, and the shelf shows it and the other Papers by name and description; picking one of those shows spec 004's "hasn't arrived" state.
8. **The Masthead Daily becomes The Morning Brief** (decision 3), with the same five Sections. The deliver run stops building `masthead-daily`, and its last bundle stays in storage. `ProvisionalPaper` and `paperFrom` give way to the definitions. An install that had it, which in practice means the simulator and your iPhone, opens on the shelf.
9. **The five seconds are measured.** In a Release build on the iPhone 18 Pro, from a fresh install: from launch to the shelf, and from the tap to the first story on screen.

## Acceptance criteria
- [ ] **Definitions.** Given the Starter Paper definitions and the seed catalogue, when tests run, then every source id exists in the catalogue, no source feeds two Sections of the same Paper, every Section has at least one source and a budget, and every Paper has at least 4 sources.
- [ ] **Delivery.** Given the local database after `pnpm ingest`, when `pnpm edition:deliver` runs after the build time, then every Starter Paper has a `latest.json` that parses, with its own Sections. Given one Paper fails to build, then the others are still published and the run fails naming that Paper.
- [ ] **Shelf file.** Given a deliver run, then `papers/shelf.json` lists every Starter Paper in the definitions' order, and each lead headline, source and image is the lead of that Paper's `latest.json`. Tested in `services/edition`, with the shelf's shape parsed in `packages/core`.
- [ ] **First launch.** Given a fresh install with a network, when the app opens, then it shows Pick your paper with every Starter Paper as a mini front page, and nothing else.
- [ ] **One tap.** Given the shelf, when a Paper is tapped, then that Paper's Edition opens, and the next launch opens on it without the shelf.
- [ ] **Five seconds.** Given a Release build on the iPhone 18 Pro, from a fresh install on Wi-Fi, then the median time from launch to the first story on screen, including the tap, is at most 5 s over 5 runs, with the tap made as soon as the shelf shows. The figures go in the PR.
- [ ] **Changing Paper.** Given the end of an Edition, when "Read another paper" is tapped and another Paper chosen, then its Edition opens and is remembered. Given the shelf opened this way, when the reader goes back, then the Edition is where they left it and the choice is unchanged.
- [ ] **Background download.** Given a chosen Paper, when the background task runs after the delivery time, then it downloads that Paper's Edition and no other.
- [ ] **Offline first launch.** Given a fresh install and no network, then each page shows the Paper's name and, in its body, its description, without a front page. The line under the heading reads "You’re offline, so today’s front pages can’t be shown. Pick a paper and it arrives when you’re back online." (decision 9) Tapping a Paper opens the Edition's "not arrived yet" state from spec 004.
- [ ] **Shelf fails.** Given a Paper's Edition cannot be fetched or does not parse, then its page falls back to its name and description as above, and the cause is logged.
- [ ] **Accessibility.** Given VoiceOver, then each mini front page is one stop that reads the Paper's name, its description and its lead headline with its source, and is a button. Given the largest accessibility text size, then each page takes the screen's width where a whole page fits the height (decision 16), shows the lead headline whole, and drops the standfirst and the two smaller headlines; nothing is clipped, and each name stays on one line (decision 8).
- [ ] **Dark.** Given the night edition, then the shelf uses the night palette from `packages/ui`.
- [ ] **E2E.** A Maestro flow starts from a fresh install, picks a Paper from the fixture shelf, relaunches and finds that Paper's Edition, then changes Paper from the end of the Edition.
- [ ] **Checks.** `pnpm check` passes, and `packages/core`'s new code has 100% branch coverage.

## States
- **Loading:** the paper colour and the shelf's heading, with no spinner and no placeholder shapes, until the four Editions arrive or two seconds pass; then a Paper still missing shows by name and description, as offline, which leaves the rest of the five seconds to the Edition (tenet 4).
- **Empty:** a Paper with no stories today shows its last front page with stories from an earlier day, with that date (decision 11). Without one, or when no Edition of it can be found, it shows its name and description, as offline. The Culture Review's sources are quiet at weekends, so its Sunday and Monday Editions can have few stories or none (decision 12).
- **Error:** names and descriptions without front pages, as when offline; the cause is logged.
- **Offline:** as above, with the line. A Paper already saved on the phone shows its saved front page.
- **Largest Dynamic Type:** full-width pages, or narrower ones in a low window (decision 16), the lead headline whole, no standfirst or smaller headlines (decision 8).
- **Dark:** night palette.
- **VoiceOver order:** the way back (when switching), the shelf's heading and its line, then each Paper in the definitions' order, read as its name, "You’re reading this one" where it applies, its description and today's lead; at the end of the Edition, the colophon and then "Read another paper".

## Out of scope
- The Local Gazette: it needs the reader's location (J1).
- The Sports Pages, until there is a permitted source of sport news (decision 2).
- "Make it yours" and every customisation: naming a Paper, sources, Sections, delivery time (J1 step 4, J3, M2).
- An anonymous account (J1 step 3). Nothing here needs one: Starter Papers are the same for everyone.
- A delivery time set by the reader, or one per reader's timezone (M2).
- Spec 002's results and ADRs 0003 and 0004. When they are written, they may drop sources from these definitions, and the change is made here.

## Tenet check
- **Does anything here use engagement for selection?** No. The shelf's order is fixed by the definitions. Which Paper a reader picks is never sent to us, except as the path of the Edition the app downloads, which the storage provider's access logs see. Nothing of ours reads those logs or counts choices, and the edition builder never sees them (tenets 1 and 9).
- **Does it add a notification, badge or infinite surface?** No. The shelf holds four Papers and ends. "Read another paper" sits after the colophon, so the Edition still ends where it did (tenet 2).
- **Does it delay the first story?** It adds one tap, which J1 asks for, and the five-second criterion measures it (tenet 4). From the second launch, the app opens straight on the Edition.
- **Performance risk?** Four small requests on first launch, one for each Paper's Edition, at the same time and for two seconds at most. The Edition after the tap is then on the phone already (spec 010); later ones arrive in the background.
- **Licences?** Unchanged: only reviewed catalogue sources, shown as specs 004 and 006 show them (tenet 8).

## Open questions
None.

## Decisions (19 Dec 2026)
1. **Starter Papers are defined on the reviewed catalogue now.** Spec 002's measurement week has barely run, because GitHub runs the scheduled workflows every few hours. Every catalogue source has passed licence review (spec 002, decision 6), so the results can only drop sources. When they do, these definitions change in this spec.
2. **Four Starter Papers in M1:** The Morning Brief, The World Desk, The Technology Ledger and The Culture Review. J1's 6 to 8 waits for more permitted sources. The Sports Pages' sources are not sport news, so they feed The Morning Brief's Sport Section instead.
3. **The Masthead Daily becomes The Morning Brief**, the general paper, with the same five Sections. `masthead-daily` is no longer built.
4. **The way back to the shelf is "Read another paper" at the end of the Edition only**, so the choice comes after the reader has finished. The masthead does not open it.
5. **Every Starter Paper delivers at 06:30 in Europe/London**, as The Masthead Daily does now. A reader's own time and timezone come with M2.
6. **Pick your paper gets a design round before the build**, as specs 004 and 006 did: the shelf, the way back and every state, in light and dark, at default and largest text.
7. **Direction B, the Newsstand, signed off.** Of three directions drawn on the simulator (a vertical rack of framed pages, the Newsstand, and a typographic contents page), the Newsstand is the design direction's "each a tiny live front page" (docs/04-design-direction.md §6). Four Papers are four pages, so the shelf ends.
8. **At the largest text, pages take the full width** (narrower in a low window since decision 16) and keep the masthead, date, picture and the whole lead headline; the standfirst and the two smaller headlines drop out rather than being cut short.
9. **Offline, the pages keep their shape**: the masthead, a heavy rule and the description in italics, with the line under the heading saying why there is no front page.
10. **The current Paper is the accent's active state** (docs/04-design-direction.md §3): its page framed in the accent colour, and "You’re reading this one" in the accent under it.
11. **A quiet Paper keeps its last front page**, dated, rather than an empty page: The Culture Review showed Friday's on 19 Dec.

## Decisions (20 Dec 2026)
12. **The Culture Review and The Morning Brief's Culture Section gain a source that publishes at weekends.** Its first delivered Edition, on Sunday 20 Dec, had 0 stories: its seven sources publish on weekdays, and over the previous 30 days its Sunday and Monday Editions would have been empty on 8 of 9 such days. The US National Archives' Today's Document posts every weekday and on most weekends, and its works are public domain, offered under CC0 (licence mode `link_only`). It joins the Archives Section, and The Morning Brief's Culture Section, which is quiet at weekends for the same reason. No other permitted arts or archives feed posts at weekends. Wikipedia's daily featured feeds are permitted under CC BY-SA, but they wait on a contact address in the fetcher's User-Agent (spec 002, decision 6). Even with Today's Document, a weekend Edition may have only one story.

## Decision (25 Dec 2026)
13. **The Morning Brief and The World Desk get more sources of their own.** Every source of The World Desk also fed The Morning Brief, and all sources have equal trust, so the newest shared story usually led both. In the hourly Editions from 22 Dec, 16:00 UTC, to 25 Dec, 12:00 UTC, the two had the same main story in 65 of 69 hours. The Morning Brief drops FCDO, the Council of the EU and Mongabay, and The World Desk drops GOV.UK's general news. They still share the Commons and Lords Libraries, Global Voices and The Conversation Global.

    Rebuilt from the 49 hourly pools of 23 to 25 Dec, the main story is the same in 4 hours instead of 49. Those 4 are Foreign Office statements that GOV.UK also puts in its general news. Half of The World Desk's stories are also in The Morning Brief, instead of 89%. An average Morning Brief has 11.0 stories instead of 14.8, and a World Desk 10.1 instead of 10.6. Those were quiet days before Christmas, so this is measured again on ordinary days in January. The lists in the seed catalogue (`papers`), which only the feed-quality report reads, are unchanged.
14. **The Morning Brief's News holds 8 stories, and Technology becomes Science and technology** with 6 places and other sources ([spec 015](015-a-fuller-paper.md), item 3). NASA, ESO and NSF are only in The Technology Ledger, so the two papers don't print the same stories. The Section keeps its id, `technology`.
15. **Epoch AI joins Science and technology** in The Morning Brief ([spec 015](015-a-fuller-paper.md), decision 3).
16. **A whole front page fits the height of the window** (26 Dec 2026, [spec 019](019-one-wide-page.md)). On an iPad on its side a page took 80% of the width, so the first screen was one photo without a headline. Where two or more fit side by side, they start at the left edge. A window too low for even a narrow page, such as an iPhone on its side, leaves the pictures out. At the largest text a page never gets narrower than 360 points, or the screen, so that its words stay whole. When the device is turned, the shelf stays on the same Paper. A reader who swipes to the end of the row has chosen the last Paper, also when others stand beside it. On an iPhone held upright, 375 points wide or more, nothing changes.
17. **The Morning Brief gets an AI Section** with 5 places, between World and Science and technology ([spec 015](015-a-fuller-paper.md), part B and decision 3). Its sources are Epoch AI, which moves there, and The Conversation's AI topic. The Conversation's Canada and Africa editions join World. The Section's drawing is a chip ([spec 016](016-a-warmer-paper.md), item 9).
18. **Today's Document counts for less in The Morning Brief.** A paper leads with its newest story when all sources have equal trust, and the US National Archives' Today's Document is often the newest at a weekend. It led 27 of the 66 hourly Editions from 25 Dec, 15:00 UTC, to 28 Dec, 08:00 UTC, on Sunday 27 Dec at 06:30 too. Its trust in The Morning Brief becomes "occasional", which halves its weight (spec 003, item 6). It stays in the Culture Section, and The Culture Review, where archives are the subject, keeps it at normal trust.

    Rebuilt for 47 of those hours, it leads none instead of 24, and the Editions have as many stories. In the same weekend, The Morning Brief and The World Desk had the same main headline in 13 of 66 hours, and in none of the three 06:30 Editions (decision 13). The World Desk had 5.5 stories on average. An ordinary week is counted from 4 January.
