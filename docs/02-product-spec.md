# Product spec (v0.1, draft)

Status: **Draft, for review.** Open questions are marked **[Q]**.

## 1. Core concepts (the domain language)

Use these words everywhere: in code, copy, tickets and prompts.

| Term | Meaning |
|---|---|
| **Paper** | A reader's newspaper: name, masthead style, sections, sources, rules, delivery time. A reader can have more than one. |
| **Edition** | One dated, finite issue of a Paper. Immutable once printed. Types: Daily, Weekend, Week in Review. |
| **Section** | A part of the Paper (Front Page, World, Tech, Local, Sport, Culture...). Has topics, sources and a story budget. |
| **Source** | A publisher or feed (RSS/Atom, publisher API, newsletter, blog). Has a trust tier set by the reader. |
| **Story** | A single news event. May be covered by several Articles (clustered). |
| **Article** | One publisher's piece about a Story. Headline, standfirst, byline, link, image, optional readable text. |
| **Rule** | A reader instruction: include/exclude topic, keyword, source; weightings; "max N stories". |
| **Starter Paper** | A curated template that gets a reader reading in 5 seconds. |
| **Clipping** | An article saved and/or shared as a newspaper-style cutout. |
| **Parked link** | A web page the reader saved for their next paper, printed there once (spec 021). |
| **Back Issues** | The archive of past Editions. |
| **Developing Story** | A Story the reader follows across Editions. |

## 2. Primary journeys

### J1. First launch to first story (≤ 5 s)
1. App opens on one question, **What do you like to read about?**, with three subjects ticked. One tap prints the reader's own paper (spec 021, step 6). One tap away is **Pick your paper**: a shelf of 6 to 8 Starter Papers rendered as mini front pages (e.g. *The Morning Brief*, *The Technology Ledger*, *The World Desk*, *The Sports Pages*, *The Culture Review*, *Local Gazette* [needs location, so asked later]).
2. The reader's own paper is printed on the phone from the day's stories. On the shelf, one tap opens today's Edition of a Starter Paper: that one is pre-built server-side and cached, so it renders instantly.
3. No account, no permissions, no onboarding carousel. An anonymous account is created silently.
4. At the end of a Starter Paper's first edition, one gentle card: *"Make it yours"* (name your paper, add sources, set delivery time).

### J2. The daily read
1. Open app → today's Edition front page (masthead, date, weather line optional, opening line, lead story, 4–10 secondary stories, the day in small, section index).
2. Read headline + standfirst on the page; tap opens the **Article view**: the story as the feed gave it (byline, time, full excerpt, image), with full text in our reader mode where the licence allows, and otherwise the publisher's page one tap away, in Safari Reader where Safari offers it (spec 006, ADR 0006).
3. Swipe/scroll through sections. Progress shown discreetly like page numbers ("Page 4 of 12").
4. After the last story, a sudoku and a fact of the day, and on Saturdays a small crossword before them, unless the reader left them out. A daily codeword and a word search from the day’s headlines for those who pick them (spec 023).
5. **End of edition** page: "That's the paper for today." Shows what's next (tomorrow's delivery time, Weekend edition), and options: browse Back Issues, follow a Developing Story. No auto-continue.

### J3. Be the editor
- Add sources: search a directory, paste a URL (we discover the feed), or import OPML.
- Set trust tiers per source: *Trusted* / *Normal* / *Occasional*.
- Sections: add, reorder, rename, set story budget (e.g. Tech: 6 stories).
- Rules: mute topics/keywords/sources; "always include" sources; perspective balance on/off (see §4).
- Delivery time and edition length (Quick 10 min / Standard 20 min / Full 30+ min).
- **"Why is this here?"** on every story → shows the rules that placed it. One tap to adjust.

### J4. Beyond today
- **Back Issues**: calendar of past editions, each still readable.
- **Weekend Edition**: longer reads, features, the week's biggest stories.
- **Week in Review**: the developing stories you followed, what changed.
- **Follow a Story**: "Follow this story" on any clustered Story; updates appear in a "Developing" box in future editions.

### J5. Share and grow (PLG)
- **Clip & share**: generate a beautiful newspaper-clipping image (headline, masthead, date, source credit) + link. The link opens a web page with the article link and *"Make your own paper"*.
- **Share your paper**: public read-only web page of a Paper's settings ("Deniz's Morning Ledger: 12 sources, 5 sections") that others can **copy** in one tap. This is our template growth loop.
- **Gift an edition**: send today's edition as a web link to someone.
- **Letters to the Editor** (feedback): available from the masthead menu and via shake gesture. One text field, optional screenshot (auto-attached, reviewable), optional "rate today's edition" 1–5. Sends with app version and device, never content history unless the reader ticks it.
- **Corrections & Amendments**: an in-app changelog written in newspaper voice, showing what we fixed from Letters. Closes the feedback loop publicly.
- **Referral**: "Give a friend a month of the paid tier" when paid exists. No dark patterns.

## 3. Platforms and form factors

- **iPhone first**, then **iPad** (with a true multi-column broadsheet layout), then **web** (reading + sharing + settings), then **Android**.
- One codebase for iOS, Android and web (see architecture).
- Offline: today's Edition (text + images) is fully downloaded at delivery time; readable on a plane.

## 4. Edition assembly rules (the "editor" logic)

Transparent, deterministic and explainable. Inputs are **only** reader settings + article metadata + time.

1. Gather candidate articles from the reader's sources since the last edition.
2. Deduplicate (canonical URL, near-duplicate text) and cluster into Stories.
3. Score each Story per Section: topic match × source trust tier × recency × coverage breadth (how many of *your* sources cover it).
4. Fill each Section up to its budget, enforcing **source diversity** (no more than N stories from one source per section). Places that new Stories leave go to older ones, first seen in the last 72 hours and not in the Paper's last three Editions (spec 015).
5. Pick the Front Page: top-scoring Stories across sections, max 3 per section and 2 per publisher. In the reader's own Paper one publisher can fill places that would stay empty, and with sites we suggested in it, the event that most publishers carry leads (spec 022).
6. Optional **perspective balance**: if enabled and the reader tagged sources by perspective, a Story's article choice rotates across perspectives. [Q] how to tag perspective fairly; reader-defined only for v1.
7. Freeze → Edition is immutable and stored.

Explicitly excluded signals: clicks, read time, scroll depth, shares, what other users read, sponsor relationships.

## 5. Content and licensing [Q — biggest product risk]

- v1 shows **headline, standfirst/excerpt, byline, image, link** as provided by the feed, and opens the publisher's page for full text.
- Our server publishes full text only when the feed itself does so under a licence that allows it, or with a publisher agreement. When a reader opens a story, their own phone may fetch its whole text from the publisher's page (spec 024, ADR 0011), in builds for Deniz's own devices only for now.
- Images: use feed-provided images; respect hotlinking/caching terms. [Q] legal review needed before launch.
- AI is never used to write or rewrite articles. It may be used behind the scenes for topic tagging and clustering. Any AI-generated text shown to readers (e.g. a one-line "what changed" in a developing story) is labelled and can be turned off. [Q] keep out of v1 entirely?

## 6. Accounts, privacy, monetization

- Anonymous by default; Sign in with Apple / email magic link to sync across devices.
- Free tier: 1 Paper, Daily edition, up to ~15 sources. Paid tier [Q pricing]: multiple Papers, unlimited sources, Weekend/Week in Review, Back Issues beyond 7 days, custom mastheads. The iPad's wide page is for every reader (spec 019).
- Analytics: privacy-respecting, aggregate, opt-out. Stored separately from anything the edition builder can read.

## 7. Non-functional requirements

| Area | Target |
|---|---|
| Cold start → readable edition | ≤ 1.5 s on a 3-year-old iPhone (cached edition) |
| First-ever launch → first story | ≤ 5 s including Starter Paper pick |
| Interaction response | ≤ 100 ms visible response; 60/120 fps scrolling |
| Offline | Today's edition fully readable |
| Accessibility | Dynamic Type to XXXL, VoiceOver complete, WCAG 2.2 AA contrast, reduced motion respected |
| Crash-free sessions | ≥ 99.8% |
| Edition delivery | Built and pushed to device before the reader's delivery time, 99% of days |

## 8. Out of scope for v1

Comments, social features, video, podcasts, paywalled-content bypassing (a story that its page marks as not free opens at the publisher, spec 024), AI summaries, Android, newsletters-as-sources (v1.1 candidate), local news (v1.1 candidate).

## 9. Milestones (proposal)

| Milestone | Outcome |
|---|---|
| **M0 Foundations** | Repo, CI, design tokens, typography prototype, ingestion of 50 seed sources |
| **M1 Read** | Starter Papers, Daily Edition, Article view, End of edition, offline. Internal TestFlight. |
| **M2 Edit** | Custom papers, sources, sections, rules, "Why is this here?" |
| **M3 Grow** | Letters to the Editor, Clip & share, Share your paper, web reader. Public TestFlight beta. |
| **M4 Beyond today** | Back Issues, Weekend edition, Follow a story. App Store launch. |
| **M5** | Paid tier, Android. |

Changed 20 Dec 2026: the App Store launch comes after M2, with the launch essentials, and the M3 and M4 features follow as updates. Changed 26 Dec 2026: the iPad's wide page (spec 019) left M4 and comes before that launch. See docs/06-launch-plan.md.

## 10. Open questions

1. ~~Product name~~ Decided: Slowpaper (docs/naming-ledger.md). Masthead identity (the nameplate's style) is still open.
2. Licensing stance and source directory (curated vs. open).
3. Do AI-assisted features belong in v1 at all?
4. Pricing and the free/paid line.
5. Is "perspective balance" a v1 feature or later?
