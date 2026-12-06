# ADR 0002 — Build the client with Expo (React Native)

Date: 2026-12-05 · Status: **Accepted with conditions** (draft verdict 2026-12-06, from the M0 spike; final once the older-iPhone run below is done)

## Context
Masthead targets iPhone first, then iPad, web and Android. The experience must feel native: fast scrolling, refined typography, tactile transitions. The team is small and builds mostly with agents, so the number of codebases matters a lot.

## Decision
One TypeScript client built with Expo (React Native, New Architecture), Expo Router, Reanimated, FlashList and expo-image, shipped to iOS, iPadOS, web and later Android.

The decision becomes final only if the M0 spike meets its pass criteria on a real, older iPhone. If it fails and the cause cannot be fixed within the spike's timebox, we write ADR 0003 to move the iOS client to native SwiftUI.

## Spike verdict (draft, 2026-12-06)
Full results: docs/spikes/000-results.md. Measured on an iPhone 18 Pro, Release build:

| | Criterion | Result |
|---|---|---|
| P1 | Scrolling, ≤ 1% dropped frames | Pass on the median: 0.37% (strict), 0.16% (in motion); one of three runs at 1.14% on the strict measure |
| P2 | Tap → article visible ≤ 100 ms | On the limit: 92 ms median to the first frame, about 100–110 ms on screen; 2 of 5 taps over |
| P3 | Cold start ≤ 1.5 s | Pass: about 330 ms |
| P4 | Typography next to native | Pass: same as a SwiftUI reference of the same story, by eye |
| P5 | VoiceOver order | Pass |
| P6 | Web rendering | Pass |
| P7 | JS bundle < 3 MB | Pass: 2.69 MB, little headroom |

**Verdict: keep Expo.** Typography, accessibility, start-up and web, the areas where React Native was most likely to fall short, hold up. The one weak spot is tap-to-article latency, and the spike suggests its cause is how much the article screen draws on its first frame, which we control, rather than the framework.

Conditions:
1. **Older-iPhone run.** Repeat P1–P3 on an iPhone 13 or SE (3rd gen) before M1 feature work starts. This makes the decision final.
2. **Tap-to-article is a tracked budget.** The article-view spec must include rendering on press-in, a light first frame (text first, image after) and a measured result on the older iPhone.
3. **Fallback before a rewrite.** If, after that work, the older iPhone still shows a P2 median over 120 ms or a P1 median over 1%, first try a native article screen inside the Expo app (an Expo module written in SwiftUI). Write ADR 0003 to move the whole iOS client to SwiftUI only if that also fails.
4. **Typography decisions stand.** Ragged-right text and no drop caps (docs/04-design-direction.md). Justified, hyphenated text needs a native text module and is not planned for v1.
5. **Budgets in CI.** Fail the build if the iOS JS bundle exceeds 3 MB. Profile fast flicks on the front page when it is rebuilt in packages/ui.

## Alternatives considered
- **Native SwiftUI, then Kotlin, then a web app.** Best iOS fidelity and direct access to Apple's text system. Three codebases, three times the agent and review work, and web sharing pages built separately. Kept as the fallback.
- **Flutter.** One codebase, but its own rendering engine, so text and system behaviour (Dynamic Type, VoiceOver, text selection) feel less native on iOS, and the web output is weak for shareable reading pages.
- **Web app / PWA only.** Cheapest, but weaker offline, haptics, gestures and App Store presence.

## Consequences
- Shared domain logic (packages/core) runs on client and server.
- Web URLs and deep links come from Expo Router, which the sharing growth loop needs.
- We depend on the React Native ecosystem: every native dependency must support the New Architecture (check React Native Directory before adding one).
- Typography quality must be proven early, since that is where React Native is most likely to fall short of native. The M0 spike did this for the article view (P4).
- Interaction latency, not rendering, is now the main risk; it gets a budget and a device measurement in every spec for a screen that opens from a tap.
