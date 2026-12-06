# 000 — M0 spike: newspaper typography and scrolling in Expo

Status: Done. ADR 0002 accepted: keep Expo, with conditions. No older iPhone was available, so older iPhones are measured during M1 through TestFlight (ADR 0002, condition 1).
Milestone: M0
Timebox: **5 working days.** At the end, write the result into ADR 0002 (confirm) or ADR 0003 (switch to SwiftUI).
Design: none yet; use the type and colour choices in docs/04-design-direction.md as a first pass.

## Why
ADR 0002 picks Expo on the condition that it can deliver a paper that reads and moves like a native, premium app. This spike answers that question with a throwaway prototype and measurements, before any feature is built on top of it.

This is a **spike**: the code is thrown away (or kept only as a reference). It still follows the no-slop rules for what it measures, but it does not need production structure, tests or a backend.

## What to build
A single Expo app (`spikes/edition-spike/`, outside `apps/`) with:
1. **Front page** of a fake edition: masthead with date line, lead story with image, a 2-up row of secondary stories, rules between stories, a section index.
2. **Three section pages** with ~40 stories in total, using 3 story layouts (lead, secondary with image, text-only brief). Data from a local JSON file of realistic headlines and standfirsts (written by hand or taken from public RSS excerpts, credited, not lorem).
3. **Article view** opened from a story, with a shared-element style transition (headline and image move into place).
4. **End of edition** page.
5. Fonts: one display serif for the masthead, one headline serif, one text serif, all bundled (expo-font).
6. Light and dark ("night edition") themes, plus Dynamic Type (font scaling) on.
7. An **iPad layout** of the front page with a 3–4 column grid.

## Pass criteria (all must hold on a release build)
Device: an iPhone at least 3 years old (e.g. iPhone 13 or SE 3rd gen), plus an iPad. Simulator results do not count for performance.

| # | Criterion | How measured |
|---|---|---|
| P1 | Scrolling the full edition holds 60 fps (120 on ProMotion) with ≤ 1% dropped frames | Xcode Instruments (Animation Hitches) or the React Native perf monitor, 3 runs |
| P2 | Story tap → article view visible in ≤ 100 ms; transition runs on the UI thread with no hitches | Instruments + screen recording at 240 fps |
| P3 | Cold start → front page fully drawn in ≤ 1.5 s with local data | Instruments App Launch template |
| P4 | Typography holds up next to a native reference: kerning, ligatures, hyphenation/justification choices, optical sizes, line height, no clipped glyphs at the largest accessibility size | Side-by-side screenshots against a small SwiftUI reference screen of the same story, reviewed by you |
| P5 | VoiceOver reads the front page in a sensible order, every story is one focusable element with headline + source | Manual VoiceOver pass |
| P6 | The same code renders the front page on web at desktop width without layout breakage | Browser screenshot |
| P7 | App bundle (JS) under 3 MB; no native dependency that lacks New Architecture support | expo-atlas export report; React Native Directory |

## Known risks to probe on purpose
- **Text justification and hyphenation**: newspapers use them; React Native on iOS has limited control. Decide whether ragged-right is acceptable (it often reads better on phones) or whether we need a native text module.
- **Drop caps, small caps and column text flow**: check what is possible without a custom native component.
- **Image decoding while scrolling**: prefetch and downsampling via expo-image.

## Output
1. A short report in `docs/spikes/000-results.md`: each criterion with the measurement, screenshots, recordings, and what had to be done to pass.
2. ADR 0002 updated to *Accepted* (or ADR 0003 written to switch).
3. A list of the components and patterns worth carrying into `packages/ui`.

## Out of scope
Backend, accounts, real feeds, settings, Android device testing (check on simulator only), production folder structure.

## Tenet check
- Tests tenets 5 (speed) and 6 (typography) directly. No engagement, notification or onboarding questions apply.
