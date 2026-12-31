# ADR 0010 — The app may suggest news sites that we haven't cleared

Date: 2026-12-31 · Status: Proposed. Merging it accepts it.

## Context
Our rule is that a source enters the paper only if its terms let a commercial reader app show it (spec 002, decision 6). Tenet 8 makes licences a hard rule. Spec 017 let readers add any site themselves, fetched by their own phone.

Almost no daily news desk passes the rule, so the paper misses the day's main news. Many news sites offer their feeds for personal, non-commercial use only. When we suggest such a site, the reader's phone still fetches it for that one reader, but we made the choice. That goes further than spec 017.

On 31 December 2026 Deniz said yes to loosening the rule for sites that we suggest: headline, short summary and link, fetched by the reader's phone, and out when a publisher asks. Later that day Deniz chose to show pictures too. The wording below is a proposal.

Later still Deniz asked for all countries, and found the subjects too few. The subjects in point 1 were added for that; whether they fall under this exception is for Deniz to decide.

## Decision
1. **Tenet 8** gets one exception: the app may suggest well-known news sites per country, and sites about one subject such as sport or food, without asking each publisher first. The reader's own phone fetches them. The paper shows only the headline, a short summary, the picture that the feed gives and a link. A publisher whose terms or answer rule out pictures prints without them. A publisher who said no isn't suggested, and one who asks us to stop is taken out.
2. **Nothing else changes.** What our own server fetches, stores or publishes keeps the rule of spec 002. We still credit, link and never rewrite. The order and numbers of the tenets stay.
3. Before the App Store, someone qualified looks at this, pictures included.

## Alternatives considered
- **Ask every publisher first.** Cleaner, but it takes weeks, and a country without its best-known sites doesn't bring the main news.
- **Only open licences.** They bring analysis and government news, not the day's events.
- **Leave it to the reader to type in sites** (spec 017). It works, but a new reader still starts without the main news.
- **Headline and link only.** It asks less of the publisher, but a paper of bare headlines isn't worth reading.
- **No pictures unless the publisher allowed them.** It asks less of publishers and agencies, but these Sections would look plainer than the rest of the paper.

## Consequences
- Spec 022 can be built.
- A publisher may object, and Apple may ask for proof (App Store Review Guideline 5.2.2). We can take a site out by the next morning, but we can't show a licence for each one.
- Many pictures belong to news agencies, whose terms we can't see. An agency may object even when the publisher doesn't, so pictures can be switched off per site.
- A paid Slowpaper would make this harder, because many of these terms rule out commercial use. Decide again before any paid plan.
