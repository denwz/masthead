# ADR 0011 — The phone may show a story's text in the paper

Date: 2026-12-31 · Status: Proposed. Merging it accepts it.

## Context
ADR 0006 keeps the full text on the publisher's page unless a licence allows more. It calls Safari Reader fine, because the reader's own browser does the work, and rules out taking away ads with our own code. ADR 0010 lets the app suggest news sites, with headline, summary, picture and link only.

On 31 December 2026 Deniz asked to show the news inside the app, so that a reader doesn't leave it to read. For most sources no licence covers that. Several publishers allow only personal, non-commercial use, and most live from ads and counted visits.

## Decision
1. **When a reader opens a story, their own phone may show its whole text in the paper's type,** from the story's page, for that reader only. The words are unchanged, without the page's pictures and ads. The text is credited, linked, not saved, and never sent to our server. A visit counter that a publisher requires with its text is asked for once, without a cookie.
2. **Not for** a page marked as not free, a publisher to whom we promised otherwise, or one who said no or asks us to stop.
3. **Our own server keeps its rule** (spec 002): it takes and publishes full text only under a licence or an agreement.
4. **Until someone qualified has looked at this,** a build setting keeps it to the simulator and Deniz's own devices. No outside tester gets it before then.

This replaces what ADR 0006 says about our own reader mode and about ads, under Consequences, and widens ADR 0010 for the page behind a tap: a suggested site's story then shows its whole text, where ADR 0010 stops at headline, summary, picture and link. What the paper itself prints stays as ADR 0010 says.

## Alternatives considered
- **Safari Reader, one tap sooner.** The publisher's visit counts. But Safari decides whether Reader fits, it loads the page with its ads first, and it still looks like another app.
- **The publisher's page in a frame of our own.** Covers every story, with all its ads and cookie questions.
- **Only text that the feed holds.** 5 of 21 news feeds that we tried on 31 December hold whole stories.
- **Only sources with a licence, or that the reader chose.** Fewer objections, but the day's main news would still open elsewhere.
- **Let our server make the readable page.** It would learn who reads what, and it would copy and publish others' work.

## Consequences
- Publishers lose the ad and the counted visit for a story read here, and may object. We can switch one off by the next morning, but can't show a licence for each. Apple's App Store Review Guidelines forbid copyrighted works without permission (5.2.1) and ask that an app is specifically permitted under a service's terms to show its content, with proof on request (5.2.2). Apple also reviews the first build for outside testers.
- Sites change their pages, so some stories will fall back to the button until we repair the reader.
- A paid Slowpaper would make this harder. Decide again before any paid plan.
