# ADR 0006 — Add "The best read" as a tenet and narrow "Respect the publisher"

Date: 2026-12-18 · Status: Accepted

## Context
Tenet 7, "Respect the publisher", did two jobs. It kept us legal: honour licences, never rewrite or pass off others' work. It also asked us to "send readers to journalism", which spec 006 read as showing the publisher's page as published, with its own layout and ads. That reading made Safari Reader on the publisher's page look like a breach, although Safari Reader copies nothing, stores nothing and rewrites nothing: the publisher's server sends the page and the reader's own browser reformats it.

Every seed source is `link_only` (spec 002), so in M1 almost all reading happens on publishers' pages. If the tenets put the publisher's layout first, the reader gets the ads, pop-ups and clutter that Slowpaper exists to take away.

## Decision
1. **A new tenet 7, "The best read":** wherever a story is read, in the paper or on the publisher's page, we give the calmest reading we can (reader mode, no ads, pop-ups or clutter), within what the licence allows.
2. **"Respect the publisher" moves to 8 and keeps only its legal part:** we honour licences, credit the source and link to the publisher's own page. We never rewrite, copy beyond what a licence allows, or pass off others' work.
3. **The order:** "The best read" sits just above "Respect the publisher". Reading comfort beats the publisher's layout and ads. It does not beat selection by the reader's rules, finiteness, calm, start-up time or speed (tenets 1 to 5). Licences are a hard rule, not a tie-breaker: no tenet outranks them.
4. **"Private by design" becomes tenet 9.** References by number in docs/, CLAUDE.md, ADR 0002 and specs 002 and 005 are updated to match.

## Alternatives considered
- **Widen tenet 6 ("Typography is the interface") to cover the publisher's page.** No new tenet, but tenets 6 and 7 would pull against each other in every spec that opens a publisher's page.
- **Replace tenet 7 entirely.** Licensing, the product's biggest risk (product spec §5), would then live only in spec 002 and ADR 0003, not in the tenets every spec is checked against.

## Consequences
- Spec 006 opens publishers' pages in Safari Reader where Safari offers it. The reader can switch back to the page with Safari's own control.
- Our own reader mode with full text stays limited to sources whose licence allows it (`feed_full_text` or `agreement`). None exist yet.
- Every spec's tenet check now asks whether the reading is the best the licence allows.
- Blocking or stripping ads on a publisher's page with our own code is still out: it means changing their page, which no licence allows. Safari Reader is the reader's browser at work, not ours.
