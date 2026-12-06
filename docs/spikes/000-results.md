# 000 — M0 spike results (in progress)

Spec: [000-m0-performance-spike](../specs/000-m0-performance-spike.md) · Code: `spikes/edition-spike/`
Stack tested: Expo SDK 58.1, React Native 0.88.1 (New Architecture), Expo Router 58, FlashList 2.3, Reanimated 4.7, expo-image 58.
Status: **P1–P3 measured on an iPhone 18 Pro (6 Dec 2026).** Cold start passes easily, scrolling passes on the median, tap-to-article sits on the 100 ms limit. P4 (typography next to native) and P5 (VoiceOver) pass. ADR 0002 accepted: keep Expo, with conditions. No older iPhone was available, so older iPhones are measured during M1 through TestFlight (ADR 0002, condition 1).

## Results so far

| # | Criterion | Result | Evidence |
|---|---|---|---|
| P1 | Scroll at 60/120 fps, ≤ 1% dropped frames | **Pass on the median on a current iPhone; one run over the limit on the strict measure.** iPhone 18 Pro (120 Hz, ProMotion), Release, three 35 s recordings: full scroll at reading pace, two fast flicks, back to top. Hitch ratio is shown two ways because ProMotion drops to 80/60 Hz as a flick slows: *strict* divides by time spent at 120 Hz only; *in motion* divides by all frames at 60 Hz or faster.<br>Run 1, day: 3 hitches (all 8.3 ms); strict **0.37%**, in motion 0.16%.<br>Run 2, night: 3 hitches (8.3–12.5 ms); strict **0.36%**, in motion 0.15%.<br>Run 3, day: 9 hitches (8.3–12.5 ms, four of them within 0.6 s during a fast flick); strict **1.14% (over)**, in motion 0.45%.<br>**Median: strict 0.37%, in motion 0.16%.** No hitch reached 33 ms (2 frames at 60 Hz), so none would be visible as a stutter on a 60 Hz phone. The cluster in run 3 points at row mounting during fast flicks; worth profiling when the real front page is built in `packages/ui` (FlashList item types, image decode size). Older iPhones, where this margin matters, are measured through M1's TestFlight. | `xctrace record --template 'Animation Hitches'`, hitches and displayed-surfaces tables, 6 Dec 2026. |
| P2 | Tap → article ≤ 100 ms, transition without hitches | **Latency borderline on a current iPhone; likely a fail on an older one without work.** In-app timer (`src/spike/TapTimer.ts`, removed after this run; restore it from commit `edbb13d` to repeat P2: UIKit touch timestamp → first frame after the article lays out), iPhone 18 Pro, Release, five stories with photos: **67, 92, 92, 100, 113 ms; median 92 ms**. Add 1–2 frames (8–17 ms at 120 Hz) for the frame to reach the screen, so the article is visible at roughly 100–110 ms: on the limit, with 2 of 5 taps over it. The pressed state (story dims) shows on the next frame, so the tap never feels ignored. Ideas to try when the real article view is built: start rendering the article on press-in, keep its first frame light (text first, image after), and measure on an older phone.<br>Transition: In the native Release build (simulator), the iOS zoom transition runs: the story photo grows into the article photo over ~420 ms, with frames arriving every ~17 ms and no gaps in a screen recording. Tap-to-first-change latency still needs the device.<br>Device attempt (iPhone 18 Pro, 6 Dec): Animation Hitches while opening and closing five stories. The trace shows only ~5.5 s of screen motion (279 frames at 120 Hz, **0 hitches**), so it may not hold all ten transitions; treat it as indicative, not a result. Instruments records no touch-down times here, so latency needs either a 240 fps video or an in-app timer. | Simulator screen recording, 26 changed frames from 2.34 s to 2.76 s; `xctrace` Animation Hitches on device. |
| P3 | Cold start → front page ≤ 1.5 s | **Likely pass on a current iPhone, by a wide margin (estimate).** iPhone 18 Pro, Release, 3 cold launches, median from process start: first frame (splash) 80 ms, JS work done 173 ms, main thread settled 327 ms (runs: 330, 327, 155 ms). "Front page drawn" is estimated from when the main thread goes idle, not from a draw marker; photos arrive later from the network. To be repeated on a 3-year-old iPhone. | `xctrace record --template 'App Launch'`, life-cycle and time-profile tables, 6 Dec 2026. |
| P4 | Typography holds up next to native | **Pass.** On the iPhone 18 Pro (6 Dec 2026) the Expo article view and a SwiftUI reference of the same story, with the same fonts, sizes and Dynamic Type caps, look the same to the product owner, switching between the two apps. Known gaps stay as decided below: no justification or hyphenation, no drop caps. | `spikes/swiftui-reference/` on device, by eye. Simulator screenshots of the reference, light/dark at default and largest text: [000-swiftui-reference.jpg](000-swiftui-reference.jpg). The largest accessibility size and the value of native justified text were not reported separately. |
| P5 | VoiceOver order | **Pass on device.** iPhone 18 Pro, Release, VoiceOver swipe-through of the front page (6 Dec 2026): masthead, date, lead story, two-up stories, "Inside today" entries and the first section are read in order; every story is one stop, read as a link with headline, source and read time; nothing is read twice. | Manual VoiceOver pass by the product owner. Not yet checked: rotor headings navigation, the article view in full, iPad. |
| P6 | Same code renders on web | **Pass (basic).** Front page renders correctly at desktop width in a browser, including the 3-column grid and dark mode. | Browser screenshot. |
| P7 | JS bundle < 3 MB, no legacy native deps | **Pass, with little headroom.** Hermes bytecode 2.69 MB; fonts and assets 1.3 MB. All libraries are New Architecture only. | `npx expo export --platform ios`. |

## Typography findings (P4)

Works well:
- **All four faces load and render** in Expo Go: UnifrakturMaguntia (masthead), Newsreader (headlines, italic standfirsts), Source Serif 4 (body), Libre Franklin (utility).
- **True small caps** (`fontVariant: ["small-caps"]`) work with Source Serif 4.
- **Oldstyle and lining figures** both work, so dates and page numbers can use oldstyle figures.
- **Standard ligatures** (fi, fl, ff, ffl) render automatically.
- **Night edition** (dark mode) works from the same tokens, with no extra code per screen.
- **iPad broadsheet**: a lead story beside a rail of two, then a 2–3 column grid with column rules. It reads like a real paper.

Problems found and what we decided:
1. **Justified text is unusable on iOS.** React Native gives no hyphenation control on iOS, so justified lines are filled by letter-spacing and long words break mid-word ("telecommunicatio / ns"). **Decision: ragged-right everywhere.** It also reads better on phones. Revisit only with a native text module.
2. **Drop caps are not possible without native work.** An inline large letter is clipped by the line height and pushes the first line down; React Native has no text wrapping around a floated element. **Decision: no drop caps in v1.** If design insists, prototype a native text view later.
3. **Dynamic Type needs per-role limits.** At the largest accessibility size, a 32 pt headline became ~100 pt and two-up columns became one word per line. Fixed in the spike with design tokens:
   - Body text scales fully; headlines cap at 2×; lead headlines, section titles and standfirsts cap at 1.5× or 2× (`maxTextScale`).
   - From a 1.5× text scale, every multi-column row collapses to one column (`singleColumnFontScale`).
   - The date line wraps instead of running off screen.
4. **Single-side dotted borders render inconsistently on iOS** (only some leaders were dotted). Contents leaders use a solid rule.
5. **Expo Router's zoom transition requires a flattened style** on the zoomed image (`StyleSheet.flatten`), or it throws in development.

## Patterns worth carrying into `packages/ui`

- Colour and type **roles** in one tokens file (`paper`, `ink`, `muted`, `rule`, `accent`; `masthead`, `headline`, `standfirst`, `body`, `utility`), with day and night palettes.
- A pure, deterministic **layout function** (`edition/Layout.ts`) that turns an edition plus column count into rows. It belongs in `packages/core` and should get unit tests.
- **One link element per story** for VoiceOver.
- **Text scale limits per role** and the single-column threshold above.

## What is left to finish the spike

1. ~~Install CocoaPods and make a native build~~ Done: `npx expo run:ios --configuration Release` builds and runs on the simulator (bundle ID `app.masthead.editionspike`). Next: the same build on a **physical iPhone** at least 3 years old, following [000-device-measurement.md](000-device-measurement.md).
   - First device run is on an **iPhone 18 Pro** (current model). Its numbers are a best case: if P1–P3 fail there, Expo fails; if they pass, they still need confirming on an older iPhone, now done through M1's TestFlight (ADR 0002, condition 1).
2. ~~Measure P1, P2 and P3 with Instruments, and run the VoiceOver pass for P5~~ Done on an iPhone 18 Pro. Older iPhones: through M1's TestFlight.
3. ~~Build the small SwiftUI reference screen~~ Done: `spikes/swiftui-reference/` (app "Edition reference" on the phone). It sets the lead story ("Coastal towns agree…") with the same font files, sizes, line heights, colours and per-role Dynamic Type caps as the Expo article view, using React Native's own font-scale table. A switch at the end turns on justified, hyphenated body text (TextKit), to show what native text offers that the Expo app cannot. Compare by switching between the two apps on the phone, on the same story, for:
   - kerning and ligatures in the headline and body (fi, fl, ff);
   - line height and paragraph rhythm in the body;
   - the italic standfirst and caption;
   - the masthead face and the rule weight;
   - the same at the largest accessibility text size (no clipped glyphs, headline capped at 1.5×);
   - whether justified, hyphenated text is worth a native text module.
4. ~~Write the verdict~~ Drafted in [ADR 0002](../adr/0002-use-expo-react-native.md): keep Expo, with conditions. Accepted on 6 Dec 2026 without an older-iPhone run.

Sample stories, publications and people in the spike are fictional; photos are random placeholders from picsum.photos and do not match the stories.
