# Principles and tenets

These are tie-breakers. When two good options conflict, the higher tenet wins. Every spec, design and PR is checked against them. Changing one needs an ADR (`docs/adr/`).

## Product tenets (in priority order)

1. **The reader is the editor.** What appears in the paper is decided by rules the reader set and can see. We never rank by engagement, never train on clicks, never let monetization touch selection. *Test: can every story explain "why is this here" using only the reader's own settings?*
2. **Finite over infinite.** Every surface has an end. Editions end. Sections end. Archives are browsed deliberately, never auto-fed.
3. **Calm by default.** No ads in the reading flow, no badges, no red dots, no autoplay, no intrusive prompts. Notifications are opt-in, one per day at most.
4. **Five seconds to the first story.** This holds for every finished paper we offer. Readers who choose to make their own may take longer, and a finished paper is always one tap away. Any other step that delays reading must earn its place or move to later.
5. **Speed is a feature.** Every interaction responds in under 100 ms. Scrolling never drops a frame. A slow screen is a bug.
6. **Typography is the interface.** Reading comfort comes first. Colour, drawings and small daily corners are welcome when they give the paper character, and never compete with a headline.
7. **The best read.** Wherever a story is read, in the paper or on the publisher's page, we give the calmest reading we can: reader mode, no ads, pop-ups or clutter, within what the licence allows.
8. **Respect the publisher.** We honour licences, credit the source and link to the publisher's own page. We never rewrite, copy beyond what a licence allows, or pass off others' work. Licences are a hard rule: no tenet outranks them (ADR 0006). Two exceptions. The app may suggest well-known news sites per country, and sites about one subject, without asking each publisher first. The reader's own phone fetches those, the paper shows only their headline, a short summary, the feed's own picture and a link, and a publisher who said no or asks us to stop is left out (ADR 0010). And when a reader opens a story, their phone may show its whole text in the paper, from the story's page: its words unchanged, credited and not saved, but without the page's ads and, unless the publisher requires it, its visit counter. Not when the page is marked as not free or its publisher objects (ADR 0011).
9. **Private by design.** We collect the minimum. Product analytics are aggregate and never feed ranking.

## Experience tenets

- **Delight is in the details, not the effects.** A crisp masthead, a satisfying page settle, a good haptic on "clip". No confetti.
- **One primary action per screen.**
- **Explain, don't hide.** Every automated choice (dedup, clustering, ordering) is inspectable.
- **Empty and error states are designed**, written in the paper's voice, never generic.

## Engineering tenets

- **Quality over speed.** We ship less, finished. A feature is done when it is tested, accessible, fast and designed, not when it runs.
- **No AI slop.** Every line of code, copy and design is intentional and reviewed by a human. One exception: of the clues and facts on the back page, a second Claude checks each one and Deniz reads a sample (spec 023). See `05-agentic-development.md`.
- **Separation that enforces the tenets.** The edition builder cannot read engagement data. This is an architectural boundary, not a policy.
- **Boring tech, sharp edges sanded.** Well-supported tools. New dependencies need a reason.
- **Docs are the source of truth.** Specs and ADRs come before code; code that diverges from the spec means the spec gets updated in the same PR, or the code is wrong.

## Monetization guardrails (to be decided, but bounded)

- Primary model: reader-paid subscription (free tier + paid tier).
- If sponsorship ever exists: one clearly labelled, fixed-position slot, like a classified, **contextual to the section only**, never targeted by behaviour, never inside an article, never animated. Readers on paid tier see none.
- Revenue can never change which stories appear or their order.
