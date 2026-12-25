# 002 — Seed sources, ingestion and feed quality

Status: Building
Milestone: M0
Design: none; this spec has no reader-facing screen.

## Why
M0 ends with "ingestion of 50 seed sources" (docs/02-product-spec.md §9). Two of the four early risks in docs/03-architecture.md §7 are still open:
- **Feed quality:** how many good sources give usable excerpts and images.
- **Licensing:** what we may store and show from each source.

The Starter Papers in J1 ("first launch to first story in 5 seconds") are only as good as the feeds behind them. If the feeds are thin, we need to know before M1 builds the edition on them. This spec ingests a curated catalogue of permitted sources (31 after review; decision 6) politely for a measurement week, scores each one, and decides which sources make each Starter Paper. The ingestion service and database it builds are the ones M1 keeps.

## What to build
1. **Seed catalogue.** `services/ingest/seed/Sources.ts`: sources whose terms permit Slowpaper's use (decision 6), English-language and international, at least 4 for each of the five Starter Papers available at launch. Those are The Morning Brief, The Technology Ledger, The World Desk, The Sports Pages and The Culture Review. The Local Gazette waits, because it needs the reader's location. Each source has:
   - publisher and homepage;
   - feed URL;
   - Starter Paper(s);
   - language;
   - **licence mode**, with a link to the evidence (see below).

   Claude drafts the list, checking each feed and its licence evidence, and you review it before the first fetch.
2. **Licence modes.** Each source has one of three:
   - `link_only` is the default. We store and show only what the feed provides: headline, excerpt, byline, image URL and link.
   - `feed_full_text` applies when the feed itself publishes the full article. Reader mode is allowed in M1.
   - `agreement` applies when a publisher agreement allows more. None exist yet.

   For `link_only` sources, full article text is never stored, only its word count, so the report can say which feeds carry it.
3. **`packages/db`.** Postgres schema and migrations with Drizzle (docs/03-architecture.md §3). It holds the tables this spec needs, nothing more:
   - `source`, matching the catalogue;
   - `article`, the first-cut columns from §5 minus `simhash` and `topics`, plus `guid`, `fetched_at`, `excerpt_truncated` and `full_text_words`;
   - `fetch_log`: one row per fetch, with status, ETag, Last-Modified, duration, item count and error.

   Tests and local runs use PGlite (Postgres compiled to WebAssembly, so no Docker or Postgres install is needed). The measurement week runs against a hosted Supabase Postgres.
4. **`services/ingest`.** A TypeScript worker. `pnpm ingest` makes one polite pass over every active source.
   - **Conditional GET:** it sends the stored ETag and Last-Modified, and a 304 response is logged without parsing.
   - **Per host:** one request in flight at a time, at least 10 seconds apart. Each request has a 15-second timeout, a 5 MB response cap, and follows at most 5 redirects.
   - **Respect:** robots.txt rules for the feed path are honoured. 429 and 503 responses with Retry-After are honoured. 410 Gone marks the source `gone`. Repeated failures back off, doubling up to 24 hours, or up to 3 hours when the server never answered (decision 10).
   - **Identity:** a User-Agent naming Slowpaper's feed fetcher.
   - **Formats:** RSS 2.0, Atom 1.0 and JSON Feed 1.1 are parsed into one Article shape.
   - **Normalisation never rewrites a publisher's words:**
     - the canonical URL drops tracking parameters (`utm_*`, `fbclid`, `gclid`, `mc_*`) and the fragment;
     - text is decoded from entities, stripped of markup, and has its whitespace collapsed;
     - an excerpt ending in "…", "[…]" or "Read more" is flagged `excerpt_truncated`, not shortened further;
     - the image is the first of `media:content`, `media:thumbnail`, an image `enclosure`, or the JSON Feed `image`. Failing those, it is the first `<img>` in the feed's own content or description HTML, skipping any declared smaller than 100 px (tracking pixels, icons) (decision 7).
   - **Idempotent:** an article seen again, by guid or canonical URL within the same source, updates its row rather than duplicating it.
   - Article pages are never fetched. Readability and og:image extraction wait for a licence decision per source.
5. **Measurement week.** A scheduled GitHub Actions workflow runs `pnpm ingest` hourly for 7 consecutive days against the Supabase database, whose connection string is a repository secret. GitHub can start scheduled runs late or skip them under load; gaps are listed in the results. An article is deleted 30 days after its feed last listed it, and never while the feed, as last read, still lists it, so an old story cannot come back as new. Once a source is gone or has left the catalogue, only the 30 days count.
6. **Feed-quality report.** `pnpm feed-report` reads the database and prints a Markdown table per source and per Starter Paper:
   - fetch success rate;
   - median new articles per day;
   - median delay from published to first seen;
   - share of articles with a usable excerpt (at least 80 characters, not equal to the headline, not truncated);
   - share with a byline;
   - share with a usable image (feed-provided, https, at least 600 px wide). Width is taken from the feed when given. Otherwise it is read from the image header of a sample of up to 5 images per source.
7. **Results.** The report for the week goes into `docs/spikes/002-results.md`, with:
   - a recommendation of which sources make each Starter Paper, and which are dropped and why;
   - an ADR (0003) recording the licensing stance for v1 (decisions 3 and 6) and anything the week showed that changes it;
   - an ADR (0004) recording the backend data stack this spec puts in place (Postgres, Drizzle, PGlite for tests, Supabase for hosting).
8. **Checks.** `services/ingest` and `packages/db` join `pnpm check`. Migrations apply to an empty database in CI.

### A usable source
A source is usable when, over the measurement week, all of these hold:
- at least 95% of fetches succeed;
- at least one new article on a median day;
- at least 80% of articles have a usable excerpt;
- at least 50% have a usable image. Text-only sources, such as wire briefs, are allowed in the Morning Brief if the paper as a whole still meets its image target.

### A usable Starter Paper
A Starter Paper is usable when, over the week:
- at least 6 of its sources are usable;
- together they give at least 25 new stories on a median day, enough for a Standard, 20-minute edition;
- at least half of the stories have a usable image.

## Acceptance criteria
- [ ] **Catalogue.** Given the seed catalogue, when tests run, then:
  - every source has a publisher, homepage, feed URL, at least one Starter Paper, a language and a licence mode with an evidence link;
  - feed URLs are unique;
  - each of the five Starter Papers has at least 4 sources.
- [ ] **Conditional GET.** Given a source fetched before with an ETag and Last-Modified, when `pnpm ingest` runs again, then it sends both headers, and a 304 is logged as not modified with no items parsed.
- [ ] **One request per host.** Given two sources on the same host, when ingest runs, then their requests never overlap and are at least 10 seconds apart.
- [ ] **Errors.** Given a 429 or 503 with Retry-After, then the source is skipped until that time. Given a 410, then the source is marked `gone` and not fetched again. Given a timeout, malformed XML or a response over 5 MB, then the error is logged and the rest of the pass continues.
- [ ] **Server that never answers.** Given a source whose server has not answered several times in a row, when passes run every hour, then it is tried at least every 3 hours. Given a source that keeps answering with an error, then the wait doubles up to 24 hours (decision 10).
- [ ] **Formats.** Given an RSS 2.0, an Atom 1.0 and a JSON Feed 1.1 fixture describing the same article, when each is normalised, then the results are equal.
- [ ] **Normalisation.** Given article links with tracking parameters and a fragment, when normalised, then they share one canonical URL. Given the same article on two passes, then it is stored once.
- [ ] **Truncation.** Given an excerpt ending in "…" or "Read more", when normalised, then it is stored as the feed gave it, without the markup, and flagged `excerpt_truncated`.
- [ ] **Licence.** Given a `link_only` source whose feed carries full article text, when ingested, then no article body is stored and `full_text_words` records its length.
- [ ] **Left out.** Given a source with items its licence does not cover (decision 8), when its feed is ingested, then those items are not stored, neither text nor picture, and the rest of the feed is.
- [ ] **Without pictures.** Given a source whose pictures we may not show (decision 9), when a pass has run, then none of its articles has a picture, including those stored before, and its stories and texts are as they were.
- [ ] **Readable records.** Given a source of archive records (decision 11), when papers and the pool are made, then a record that is mostly codes is in none of them, also when it was stored before the rule; letters, telegrams and short captions stay; and no excerpt names where a record is filed.
- [ ] **Migrations.** Given an empty Postgres (PGlite in tests, Postgres in CI), when migrations run, then they apply cleanly. `pnpm check` covers `packages/db` and `services/ingest`.
- [ ] **Measurement week.** Given the measurement week, when it ends, then 168 hourly passes have run (or the gaps are listed in the results) and `pnpm feed-report` prints the tables above.
- [ ] **Results.** `docs/spikes/002-results.md` names the usable sources for each Starter Paper, and ADRs 0003 and 0004 are written.
- [ ] **Outcome.** The results say which Starter Papers are usable on permitted sources alone. For each that is not, they say what is missing, and ADR 0003 decides whether it launches thinner, waits for publisher agreements, or stays out of the launch.

## Failure modes
There is no reader-facing screen, so loading, empty, offline and Dynamic Type states do not apply. Instead:
- **Feed down, slow or malformed:** logged per fetch and counted in the report; never stops the pass.
- **Most feeds failing:** when more than half of the catalogue's sources give nothing in a pass, the hourly run fails, which raises the alarm, after the hour's Editions are published. A source gives nothing when its fetch fails, when it is waiting after failures, when robots.txt disallows it, or when it is gone.
- **Moved feed (301 or 308):** followed and logged. The catalogue is updated by hand, not automatically.
- **Wrong or missing dates:** `published_at` falls back to first seen and is flagged, so freshness is not overstated.
- **Odd encodings:** the declared charset is honoured, and undeclared feeds are decoded as UTF-8. Replacement characters are counted in the report.

## Out of scope
- Clustering stories across sources, deduplicating near-identical text, and topic tagging. These come with M1's edition spec, in `packages/core`.
- Building editions and the edition build-time risk (docs/03-architecture.md §7, risk 4).
- Fetching article pages: Readability, og:image, reader mode.
- Image proxying, resizing and the CDN.
- Sources added by readers: feed discovery from a URL, OPML import, the source directory (J3).
- The API, auth, analytics and any reader data.
- The Local Gazette Starter Paper.

## Tenet check
- **Does anything here use engagement for selection?** No. Sources are chosen by a human against published criteria; there are no readers yet.
- **Does it add a notification, badge or infinite surface?** No.
- **Does it delay the first story?** No; it runs entirely server-side.
- **Performance risk?** None for the app. For publishers: one request per host at least 10 seconds apart, conditional GET, and backoff. Respect the publisher (tenet 8): nothing is stored beyond what the licence mode allows, and nothing is rewritten.
- **Private by design?** No reader data exists in this spec.

## Needs from you before the measurement week
- A Supabase project (the free tier is enough) and its Postgres connection string, saved as the repository secret `INGEST_DATABASE_URL` on denwx/masthead. Claude does not create accounts or handle the credential.
- Review of the drafted sources (done 13 Dec 2026: 31 permitted sources).

## Decisions (13 Dec 2026)
1. **Sources:** English-language and international (UK, US and global publishers).
2. **Measurement week:** a hosted Supabase Postgres, written to by an hourly scheduled GitHub Actions run. Tests and local runs use PGlite.
3. **Licensing stance for v1:** link-only by default; full text only where the feed itself publishes it (licence mode `feed_full_text`), as docs/02-product-spec.md §5 proposes. Recorded in ADR 0003.
4. **The list:** Claude drafts the 50 sources against the criteria above; you review them before the first fetch.
5. **Test runner for backend packages:** Node's built-in runner (`node --test`), not Jest. Node 24 runs the TypeScript directly, so `packages/db` and `services/ingest` need no build step. This amends spec 001, decision 3, which now covers the app and `packages/ui`.
6. **Permitted sources only** (after the first draft): a source enters the catalogue only if its terms permit a commercial reader app to show its headline, excerpt, image and link. That means public domain or an open government licence, a Creative Commons licence without NC, or an explicit feed grant for third-party apps. The first draft of 50 found almost every major publisher limits its feeds to personal or non-commercial use, and BBC, ESPN and Variety's feed grants do not cover commercial apps. The permitted catalogue has 31 sources. Sports Pages (4 sources, mostly analysis) and Culture Review (7, low volume) are not expected to meet the usable-paper bar; the week measures how far they fall short. Images are covered source by source at best, which ADR 0003 must address before any thumbnail ships. Wisconsin Watch (asks not to be stored as a database) and Wikipedia (its User-Agent policy needs contact details) were left out.
7. **Images in the feed's HTML count** (before the week): most permitted feeds put their picture in the content or description HTML rather than in media tags, so the first such `<img>` is used when media tags are missing. It is still what the feed provides; article pages are still never fetched.
8. **Astronomy Picture of the Day is left out of NASA's feed** (24 Dec 2026). NASA's feed also carries this daily series. [Many of its pictures are copyrighted](https://science.nasa.gov/apod/apod-faq/) by their makers, and [neither NASA nor the series can grant permission to use them](https://science.nasa.gov/apod/apod-about/), so NASA's own terms do not cover them. The feed does not say whose a picture is, so the whole series is left out, text and picture. The rest of NASA's feed stays.
9. **Wikimedia's blog goes without pictures** (Deniz, 25 Dec 2026), until the app can print their credit. Many of its pictures have a Creative Commons licence that asks for the maker's name. The feed gives it at most in a caption, which we don't store. The stories stay, also those printed in full (spec 014). The feed-quality report counts no usable image for this source; that is our choice and no reason to drop it. It is one line on the source in the catalogue (`withoutPictures`). Taking that line out brings the pictures back, for the stories the feed lists when it next changes. Other sources' pictures wait for Deniz's decision before the App Store.
10. **A server that never answers is tried again within 3 hours** (Deniz, 25 Dec 2026). From 18 to 25 December, 35 of the hourly runs' 51 tries to reach Futurity timed out, all of them on GitHub's machines in Azure. A third of the time the next try worked, but with the wait doubling up to 24 hours, the feed once went unread for 60 hours. So when no answer arrives (no connection, or none in time), the wait stops growing at 3 hours. Any answer that is an error, such as 403, 429 or 500, or that breaks off or isn't a feed, still doubles the wait up to 24 hours: that publisher's server may want us to stay away. An answer too broken to have a status, or a redirect to an address we can't open, counts as no answer.
11. **Unreadable records of the National Archives are left out** (Deniz, 25 Dec 2026). Its posts are archive records, and some are codes rather than something to read, such as the back of a photo typed over line by line. One of them led The Morning Brief that day. So a paper and the story pool leave out a record when too many of its words have a number in them: at least four, and more than one word in eight, or one in four in a record of more than 150 words, which has room for a table beside its sentences. Dates and counting words ("2nd") don't count, nor do headings and quotes, where the record's title and place are. The limits were set on the 600 newest posts, from March 2025 on: 11 go, and no letter, telegram or plain caption. When in doubt a record stays, also one whose whole text we don't have. The records are stored as before and judged when a paper is made (`services/edition/src/ArchiveRecords.ts`), so the rule also covers those stored earlier, and a change to it works from the next hour, both ways. No other source is judged. The excerpt leaves out where a record is filed ("Record Group 330: …") and a title that repeats the headline (`archiveRecords` in the catalogue). The whole text, where the paper prints it (spec 014), keeps the filing lines.
