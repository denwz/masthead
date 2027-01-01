# 003 — Edition assembly in packages/core

Status: Shipped (denwx/masthead#6, merged 13 Dec 2026)
Milestone: M1
Design: none; this spec has no reader-facing screen. It produces the data the M1 edition screens render.

## Why
J1 says today's Edition of a Starter Paper is "pre-built server-side and cached, so it renders instantly", and J2 describes what that Edition holds: a Front Page with a lead story and 3 to 5 secondary stories, sections, and an end. Nothing builds an Edition yet. Product spec §4 sets the rules: transparent, deterministic and explainable, with inputs that are **only** reader settings, article metadata and time. Tenet 1's test ("can every story explain *why is this here* using only the reader's own settings?") is easiest to keep if the assembly is one pure, well-tested function, and docs/03-architecture.md §4 puts it in `packages/core` so the client can reuse it to preview rule changes in M2.

The fourth early risk in docs/03-architecture.md §7, **edition build time for N readers within delivery windows**, is still open. Assembly is most of that cost, so this spec measures it.

This spec needs no results from the spec 002 measurement week: it works on articles shaped like the ones `services/ingest` stores. Which sources each Starter Paper uses, and building and delivering Editions on a schedule, come in later specs.

## User stories
- As a reader, I want today's Edition to contain the most relevant new stories from my sources, organised by my sections, so that I can read the day's news in one finite sitting.
- As a reader, I want each story to appear once, even when several of my sources covered it, so that the paper doesn't repeat itself.
- As a reader, I want to know why any story is in my paper, so that I can trust it and change my rules.
- As the team, we want proof that building an Edition is cheap enough to build every reader's paper before their delivery time.

## What to build
1. **`packages/core`**, a new workspace package: domain types and pure functions. No I/O, no clock, no randomness, and no imports from `packages/db`, `services/`, `apps/`, analytics code or Node built-ins, so the same code can run on the server and, from M2, in the app. Enforced by an ESLint boundary like spec 001's, with rule tests.
2. **Domain types**, using the domain words: `Paper` (name, sections, sources, rules, delivery time and timezone), `Section` (name, position, story budget), `PaperSource` (source, trust tier `trusted` / `normal` / `occasional`, optional section), `Rule`, `Article` (the fields `services/ingest` stores), `Story`, `Edition`, `EditionItem`, `Reason`. There is no field for clicks, read time, shares, other readers' behaviour or sponsors (§4's excluded signals); adding one would mean changing this spec.
3. **Stories.** Two steps, both deterministic and lexical, with no AI or embeddings (decision 1):
   - **Duplicates:** articles with the same canonical URL, or near-identical text (SimHash of headline plus standfirst, Hamming distance ≤ 3 of 64 bits), are one article; the copy from the higher-trust source, then the earliest, is kept.
   - **Clustering:** articles from different sources about the same event join one Story when their headline-and-standfirst terms overlap enough (proposed: Jaccard similarity of significant terms ≥ 0.4, published within 36 hours of each other). Clustering is incremental: new articles join an existing recent Story or start one, so a Story keeps its identity across passes. A Story's key is its earliest article's id.
   - Clustering runs once per ingest pass for the whole catalogue, not per reader. Merging two different events is worse than missing a match, so the thresholds favour precision.
   - As built: an article is compared with each recent Story's **first** article, not with every member, so one borderline article cannot chain two events together; and words only join it to a Story with **no article from its own source** yet, so one source's template headlines (travel advice for two countries) stay apart. The same canonical URL always joins. Both came from testing: the labelled fixture and the 832 articles from the spec 002 run (see docs/spikes/003-results.md).
4. **Candidates.** For one Paper and a cutoff time: Stories with at least one article from the Paper's sources first seen since the previous Edition's cutoff (or in the last 24 hours for a first Edition), minus muted sources and articles matching an exclude rule. Only the Paper's own sources count anywhere in its Edition: coverage, article choice and reasons.
   Since spec 015, places these leave go to older Stories: first seen in the last 72 hours and not in the Paper's last three Editions. A new Story always goes first. A copy of a printed article that another feed lists later doesn't make its Story new.
5. **Section matching** (decision 3). A Story belongs to a Section through its articles' sources (a source assigned to that Section) or a section keyword rule matched in the headline or standfirst (whole words, ignoring case and simple plurals; exclude keywords match the same way). A Story matching several Sections goes to the closest match (spec 015): a word the reader chose, then a feed about one subject, then a general feed (`generalFeeds`), and within a step the earlier Section. The 0.8 of item 6 is for a Story whose Section no source of its own feeds.
6. **Scoring**, per §4, with every constant in one exported table and recorded here (starting values; decision 5):
   - **section match:** 1.0 by source, 0.8 by keyword only;
   - **trust:** trusted 1.5, normal 1.0, occasional 0.5, taken from the best source covering the Story;
   - **recency:** halves every 12 hours before the cutoff, from the Story's newest article (its published time, but never later than when it was first seen, so a feed's future date earns nothing);
   - **coverage breadth:** 1 + log2(number of the Paper's sources covering the Story), counted after duplicates, so syndicated copy counts once.

   Score = product of the four. Ties break on newest article, then Story key, so the order is total.
7. **Filling sections.** Each Section takes its highest-scoring Stories up to its budget, with **source diversity**: at most 2 Stories per source per Section, where a Story counts against the source of the article shown for it. The article shown is the one from the highest-trust source, then from a source of the Story's Section, then with a usable standfirst, then with an image, then the earliest (the main story of a Paper with sites we suggested shows its newest: spec 022, item 7); if that source is at its cap, the next article from another source is used, and if none is left the Story is skipped.
8. **Front Page** (decision 2). After the sections are filled: a quarter of the Stories, from 5 to 11 with the lead (spec 016), new ones first (spec 015), then highest scores first, at most 2 from one Section and 1 from one publisher, whose feeds count together (spec 015, item 6). A place that leaves goes to a third Story from a Section, and only then to a second from a publisher, never more, so a larger Front Page is full and a small one stays varied (spec 016). Only in the reader's own Paper do places still empty go to more Stories from a publisher, at most 3 from one Section and 2 from one source (spec 015, item 6). They move to the Front Page and are not repeated in their Section, so an Edition's length is the sum of its Section budgets. In a Paper with sites we suggested, the event that most publishers have comes first (spec 022, item 7).
9. **Edition.** `assembleEdition(paper, stories, previousEdition, cutoff)` returns the Front Page, the Sections in order (an empty Section stays, with no items, so the screen can say so), the story count, and the end: the next delivery time in the Paper's timezone, correct across daylight-saving changes. An Edition is delivered at the first delivery time at or after its cutoff; the next one comes at the same local time the following day. The same inputs give a deep-equal Edition whatever order the stories and articles arrive in.
10. **Reasons.** Every `EditionItem` carries structured reasons, not prose: the Section and how it matched (source or keyword, with the keyword), the source's trust tier, the coverage ("covered by 3 of your sources"), the newest article's time, its Front Page rank, whether it is an older Story in a place new ones left (`filled`, spec 015), and, when the best source was at its cap and another source's article is shown, which source. The trust reason names the source of the article that would be shown first; a main story shows its newest report instead (spec 022, item 7). Copy is written by the client. Every reason refers only to the Paper's settings or the articles, so "Why is this here?" is exact, as `edition_item.reasons` in docs/03-architecture.md §5 expects.
11. **Benchmark** (`pnpm --filter @slowpaper/core bench`), on a synthetic catalogue from a seeded generator so the numbers repeat:
    - clustering an hour of articles (2,000) into the last 48 hours of Stories (50,000 articles);
    - assembling one Edition for a Paper of 15 sources and 5 Sections;
    - assembling Editions for many Papers in a row, for throughput.

    It prints p50, p95 and Editions per second per core. **Target (decision 4): 100,000 Editions in a 30-minute window**, which is about 56 Editions a second. On one core that means an Edition in at most 50 ms at p95 (so 3 cores cover the window) and an hour's clustering in at most 10 s. The results go into `docs/spikes/003-results.md` with the answer to risk 4: the cores needed for the target, measured on a GitHub runner and a laptop. CI runs the benchmark and fails at twice the target (100 ms and 20 s), to catch an accidental quadratic.
12. **Checks.** `packages/core` joins `pnpm check`, tested with Node's test runner (spec 002, decision 5) and **100% branch coverage enforced** (docs/05 §7). Clustering quality is tested on a hand-labelled fixture of made-up articles: no false merges, and at least 70% of same-event pairs found.

## Acceptance criteria
- [x] **Purity.** Given `packages/core`, when lint runs, then importing `packages/db`, `services/`, `apps/`, analytics code or a Node built-in fails, and the rule tests prove it.
- [x] **Determinism.** Given the same Paper, stories, previous Edition and cutoff, when `assembleEdition` runs twice, or with the stories and articles shuffled, then the two Editions are deep-equal.
- [x] **Duplicates.** Given two articles with the same canonical URL, or headlines and standfirsts within the SimHash distance, then they count as one article, and the higher-trust source's copy is kept.
- [x] **Clustering.** Given the labelled fixture, when clustered, then no two different events share a Story and at least 70% of same-event pairs do. Given a new article about an existing Story, then it joins that Story and the Story keeps its key.
- [x] **Own sources only.** Given a Story covered by 5 sources of which 2 are the Paper's, then its coverage is 2, and no article, count or reason mentions the other 3.
- [x] **Window.** Given a previous Edition, then only Stories with an article first seen after its cutoff are new. Given no previous Edition, then the last 24 hours are used. (Older ones only fill places: spec 015.)
- [x] **Rules.** Given a muted source or an exclude keyword, then no article from that source, and no Story whose only articles match the keyword, appears.
- [x] **Scoring.** Given Stories that differ in one factor only (trust, age, coverage or match), then they rank in the expected order, and the constants come from the one table.
- [x] **Budgets and diversity.** Given a Section with budget 6 and 10 candidates, 5 of them from one source, then the Section (with its Front Page stories) holds 6 Stories and no more than 2 from that source.
- [x] **Front Page.** Given a full Edition, then the Front Page holds a quarter of its Stories, from 5 to 11, at most 3 from one Section and 2 from one publisher (specs 015 and 016; in the reader's own Paper a publisher can fill places that would stay empty), and none of them is repeated in its Section.
- [x] **Once only.** Given a Story matching two Sections, then it appears once, in the Section of its closest match (spec 015).
- [x] **Empty.** Given a quiet day with no candidates, then the Edition is still built, with empty Sections and a story count of 0. Given one empty Section, then it is present with no items.
- [x] **Next delivery.** Given delivery at 06:30 Europe/London, then an Edition cut off on 27 March 2027 says the next one comes at 06:30 BST on 28 March, the day the clocks go forward, and the same holds across the October change.
- [x] **Reasons.** Given any Edition, then every item has a Section reason, and every reason can be checked against the Paper or the Story's articles alone.
- [x] **Benchmark.** Given the seeded catalogue, when the benchmark runs, then it prints the three measurements, `docs/spikes/003-results.md` records them with the core count needed for the target, and CI fails above twice the target.
- [x] **Checks.** `pnpm check` covers `packages/core`, with 100% branch coverage enforced.

## States
There is no screen, so Loading, Offline, Dynamic Type, Dark and VoiceOver do not apply. The Edition carries what the M1 screens need to design their states:
- **Quiet day:** no candidates; the Edition exists with a story count of 0.
- **Empty Section:** present, with no items.
- **First Edition:** no previous Edition; the last 24 hours are used.
- **End of edition:** the next delivery time, always present.

## Out of scope
- The edition service: scheduling builds before delivery time, storing Editions, bundles, the CDN, images and offline download.
- The Starter Paper definitions (sources, Sections, budgets): they wait for the spec 002 results.
- Reader-editable rules, trust tiers, edition length (Quick, Standard, Full) and the preview in the app: M2.
- Weekend Edition, Week in Review, Developing Stories and Follow a story: M4.
- Perspective balance (product spec §10, question 5).
- Topic tagging and any AI, including embeddings (decisions 1 and 3).
- Database tables for stories and editions, which come with the edition service.

## Tenet check
- **Does anything here use engagement for selection?** No. The inputs are the Paper's settings, article metadata and time; the types have no field for anything else, and lint keeps analytics code out of the package.
- **Does it add a notification, badge or infinite surface?** No. It makes the Edition finite by construction: the sum of the Section budgets, and an end with the next delivery time.
- **Does it delay the first story?** No; Editions are built ahead of delivery. The benchmark checks that they can be.
- **Performance risk?** Clustering is the costly step; it must not compare every article with every other. The benchmark and its CI limit guard this.
- **Respect the publisher?** Articles are shown as the feed gave them; when several sources cover a Story, the shown article is chosen by the reader's trust, not by us.
- **Private by design?** No reader behaviour is read or stored.

## Decisions (13 Dec 2026)
1. **Clustering is lexical:** SimHash for duplicates and term overlap for Stories. No embeddings or other AI in M1, which keeps clustering deterministic, cheap and explainable, and leaves product spec §10, question 3 open.
2. **A Front Page story leaves its Section.** Each Story appears once, and an Edition's length is the sum of its Section budgets.
3. **Sections match by source and keyword:** each of a Paper's sources can be assigned to a Section, and Sections can have keyword rules. No topic taxonomy or tagging in M1.
4. **Benchmark target:** 100,000 Editions in a 30-minute window.
5. **Scoring constants are starting values** (weights, thresholds and the diversity cap of 2). They are tuned on real data when the Starter Papers are defined; any change updates the table in this spec.
