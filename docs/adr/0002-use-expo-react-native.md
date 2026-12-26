# ADR 0002 — Build the client with Expo (React Native)

Date: 2026-12-05 · Status: **Accepted with conditions** (2026-12-06, from the M0 spike; older iPhones are measured during M1 through TestFlight, see condition 1)

## Context
Slowpaper targets iPhone first, then iPad, web and Android. The experience must feel native: fast scrolling, refined typography, tactile transitions. The team is small and builds mostly with agents, so the number of codebases matters a lot.

## Decision
One TypeScript client built with Expo (React Native, New Architecture), Expo Router, Reanimated, FlashList and expo-image, shipped to iOS, iPadOS, web and later Android.

The M0 spike was meant to confirm this on a real, older iPhone. Only a current iPhone was available, so the decision is accepted on that result, and older iPhones are measured during M1 instead (condition 1). If they miss the budgets, condition 3 sets out what happens.

## Spike verdict (2026-12-06)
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
1. **Older iPhones are measured through TestFlight.** We have no older iPhone, and simulator timings do not count: the simulator runs on the Mac's processor, so it flatters every number. Instead:
   - M1's internal TestFlight includes at least two testers whose iPhones are at least 3 years old (iPhone 13, SE 3rd gen or similar).
   - TestFlight builds carry a diagnostics screen that shows tap-to-article times (the spike's timer, restored from commit edbb13d) and MetricKit's scroll hitch rate, launch time and hangs, read through a small Expo module. Readings stay on the phone; testers send a screenshot. Nothing is uploaded (tenet 9), and App Store builds leave the screen out.
   - TestFlight needs a paid Apple Developer Program membership. The free team used for the spike cannot upload builds.
   - Until those readings arrive, the decision rests on the iPhone 18 Pro results, which are a best case.
2. **Tap-to-article is a tracked budget.** The article-view spec must include rendering on press-in, a light first frame (text first, image after) and a measured result from an older iPhone through the TestFlight diagnostics.
3. **Fallback before a rewrite.** If, after that work, older iPhones in TestFlight still show a P2 median over 120 ms or a P1 median over 1%, first try a native article screen inside the Expo app (an Expo module written in SwiftUI). Write ADR 0003 to move the whole iOS client to SwiftUI only if that also fails.
4. **Typography decisions stand.** Ragged-right text and no drop caps (docs/04-design-direction.md). Justified, hyphenated text needs a native text module and is not planned for v1.
5. **Budgets in CI.** Fail the build if the iOS JS bundle exceeds 2.6 MiB. The limit was 3 MiB until 25 December 2026, when release builds began to leave out Hermes debug info, about 0.6 MB. The budget measures the bundle without it, as it ships (2.37 MiB that day); figures from before then include it. Release builds and the budget also leave out function names since the end of December 2026, about 0.4 MiB more. Profile fast flicks on the front page when it is rebuilt in packages/ui.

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
- M1 feature work starts before any older iPhone is measured. If the TestFlight readings miss the budgets, the fallback in condition 3 lands in the middle of M1, so the article view stays one screen with its own route, which a native screen can replace.
