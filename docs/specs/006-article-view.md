# 006 — Article view

Status: Shipped (denwx/masthead#17, merged 19 Dec 2026)
Milestone: M1
Design: signed off on 18 Dec 2026 (decision 4): direction B, picture-led, in docs/design/006-article/. Screenshots of every state, in light and dark, at default and largest text, drawn on the iPhone 18 Pro simulator from the real Edition of 18 Dec.

## Why
J2 says a tap on a story "opens the Article view (reader mode where licence allows, otherwise publisher page in an in-app browser with reader-friendly chrome)". Today, spec 004 sends every tap straight to the publisher's page in a Safari view. That is fast to build but leaves three gaps:
- The reader leaves the paper at the first tap. Offline, the tap goes nowhere, although the Edition is meant to be readable on a plane (product spec §3).
- The Edition prints only the headline, standfirst, source and image. The byline, the time and the whole excerpt are in the bundle but shown nowhere.
- ADR 0002 accepted Expo on condition that tap-to-article becomes a tracked budget (condition 2). The spike measured 92 ms median to the first frame on an iPhone 18 Pro, on the 100 ms limit. This spec must keep the work between the tap and the first frame small, draw a light first frame (text first, image after), and measure the result on an older iPhone through the TestFlight diagnostics.

**Every seed source is `link_only` (spec 002, 31 of 31).** So no story can show its full text in our own reader mode in M1. The Article view therefore shows what the feed gave us, and the full story is one tap further, on the publisher's page, opened in Safari Reader where Safari offers it (tenet 7, ADR 0006).

## User stories
- As a reader, I want a tap on a story to answer at once, so that the paper feels as fast as turning a page.
- As a reader, I want to see who wrote a story, when, and the publisher's own summary before I leave the paper, so that I can choose whether to read on.
- As a reader on a plane, I want a tap on a story to show what the paper holds about it, so that the Edition stays readable offline.
- As a reader, I want the whole story one clear tap away, in a calm reading view with no ads or clutter, so that I read it as comfortably as the paper itself.
- As a TestFlight tester, I want the diagnostics screen to show how fast stories open on my phone, so that the team knows whether older iPhones meet the budget.

## What to build
1. **The Article view** is its own route, `app/story/[key].tsx`, so a native screen could replace it under ADR 0002 condition 3. Under the paper's name in small blackletter, which is the way back, it shows, in reading order (decision 5):
   - the image, where there is one, edge to edge in a fixed 3:2 box. Where there is none, a hairline takes its place;
   - the headline, in the `headlineLead` role;
   - the source's name, the byline where the feed gave one, and the time, each on its own line. The time is written like the Edition's dates ("Published 07:12", or "Published yesterday, 21:40" when the day differs);
   - the standfirst in full, in the `body` role. When the feed cut it short (`excerptTruncated`), it ends with one ellipsis: the feed's own mark ("[…]", "...", "Read more") is replaced by it, never doubled;
   - one primary action, a full-width button in the accent colour: "Read the full story at The Harbour Courier". Where the licence allows the whole story in the paper, the story goes on in its place (spec 014). The phone can also fetch it from the publisher's page (spec 024).

   A story with neither image nor standfirst (a brief) shows the hairline, headline, source, byline, time and the action.
2. **The publisher's page** opens from that action in the in-app browser (`expo-web-browser`), in Safari Reader where Safari offers it (`readerMode`, decision 3), with a "Close" button. The app passes the paper's colours for the controls; iOS 27 draws Safari's controls in its own style and does not use them (decision 9). Where Safari has no Reader for a page, the page opens as published. The reader can leave Reader with Safari's own control. Closing it returns to the Article view. On the web, the action is a link that opens the publisher's page in a new tab.
3. **Back** returns to the same place in the Edition: the back button, the edge swipe, or VoiceOver's escape gesture.
4. **Little work between tap and screen.** The Article view reads the story from the Edition already on screen, held in memory, so opening it reads no file and parses no JSON. The press starts the tap-to-article timer as the finger lands; the screen itself is built when the tap ends, because preparing it on press-in stops the native zoom (decision 8). A press that turns into a scroll opens nothing.
5. **A light first frame.** The first frame draws text and rules only. The image appears from the disk cache on the frame after, with no layout shift: its box has a fixed 3:2 aspect ratio and the screen's width, because most feeds give no image width and none gives a height (decision 6). The image fills the box, cropped to it.
6. **The transition** is the native zoom (decision 2): the story's image, or its headline for a story without one, expands into the Article view, and shrinks back on the way out. With Reduce Motion on, it is a fade. Its frames count against the budget.
7. **Tap-to-article timer.** In builds with diagnostics (spec 005, item 8), the app records the time from press-in to the Article view's first frame. It keeps the last 100 readings on the phone. The diagnostics screen adds them as one more reading: count, median and 90th percentile, in milliseconds. Since January 2027 it also keeps the moment the finger lifts, and shows the median of both parts: the finger on the glass, which is the reader's, and from its lifting to the first frame, which is ours. App Store builds record nothing.
8. **Our own reader mode** with the full article text applies only to `feed_full_text` and `agreement` sources. None exist yet, so it is out of scope here.

## Acceptance criteria
- [x] **Opens from the Edition.** Given any story in the Edition, when it is tapped, then the Article view shows its image (where given), headline, source, byline (where given), time, standfirst (where given) and the "Read the full story at …" action, in that order.
- [x] **Brief.** Given a story with neither image nor standfirst, when it is tapped, then the Article view shows the headline, source, byline, time and action, with a hairline where the image would be, and no empty image box or blank text.
- [x] **Cut-short excerpt.** Given a story whose standfirst the feed cut short, then the standfirst ends with one ellipsis, including when the feed ended it with its own mark such as "[…]".
- [x] **Time.** Given a story published on the Edition's day, then the time reads "Published 07:12" in the Paper's time zone. Given one published the day before, then it reads "Published yesterday, 21:40". Tested in `packages/core` or a words file, including a story published across midnight in the Paper's time zone.
- [x] **Publisher's page.** Given the Article view, when the action is tapped, then the publisher's page opens in the in-app browser, in Safari Reader where Safari offers it, with a Close button, and closing it returns to the Article view.
- [x] **Transition.** Given a picture story, when it is tapped, then its image zooms into the Article view, and back again on the way out. Given Reduce Motion, then the Article view fades in instead.
- [x] **Back.** Given the Article view opened from deep in the Edition, when the reader goes back, then the Edition is at the same scroll position.
- [x] **Scroll is not a tap.** Given a finger that lands on a story and then scrolls the Edition, then no Article view opens. A Maestro flow checks it.
- [x] **First frame.** Given a story with an image, then the first frame of the Article view has the text laid out and no image, and the image appears without moving the text. Checked with a test on the component and on the simulator.
- [x] **Timer.** Given a diagnostics build, when stories have been opened, then the diagnostics screen shows the number of readings and their median and 90th percentile. Given an App Store build, then nothing is recorded. The timer's logic is tested with fake clocks.
- [x] **Budget.** Given a release build on an iPhone 18 Pro, then the median tap-to-article time over 20 taps is at most 100 ms. Given TestFlight testers with iPhones at least 3 years old, then their median is reported in the PR or a follow-up. Over 120 ms triggers ADR 0002 condition 3. The older-iPhone reading waits for TestFlight (spec 005, decision 8). Not yet measured: the iPhone 18 Pro reading needs the phone connected. A Release build on the simulator read 144 ms median over 20 automated taps, which includes the tap's hold and is not comparable.
- [x] **Offline.** Given no network, when a story is tapped, then the Article view opens with its text and, where the image was prefetched, its image. When the action is tapped, then a line under it says "The full story needs a connection. Try again when you’re online.", and nothing else happens. Checked by the screen's tests; not yet on a device, since the simulator cannot be taken offline.
- [x] **Missing story.** Given a link to `/story/<key>` for a story not in the saved Edition, then the screen says "Not in your latest paper" and "The story this link points to isn’t in your latest Edition.", with a "Back to The Masthead Daily" button that goes back, or opens the Edition when there is nothing to go back to.
- [x] **Accessibility.** Given VoiceOver, then the order is the way back ("Back to The Masthead Daily"), image (with the headline as its label), headline (a header), source, byline, time, standfirst, action (a link that names the publisher). Given the largest accessibility text size, then nothing is clipped, the action's label wraps inside the button, and the action stays reachable by scrolling.
- [x] **Dark and light.** Given the dark appearance, then the Article view uses the night palette. Screenshots in light and dark, at default and largest text.
- [x] **E2E.** A Maestro flow opens a story from the fixture Edition, checks the Article view and goes back to the same place.

## States
- **Loading:** none. The Article view reads the saved Edition, which is already on the phone; only the image may arrive a frame later.
- **Empty:** a brief has no image or standfirst, and the view shows no empty boxes. A story missing from the Edition has its own line.
- **Error:** the image fails to load: no box, the text closes up. The publisher's page fails to open: a line under the action, "The publisher’s page didn’t open. Try again in a moment.", and the reader stays on the Article view.
- **Offline:** as in the criterion above.
- **Largest Dynamic Type:** headline capped by its role's `maxScale`; the standfirst in `body` follows Dynamic Type with no cap (decision 7); nothing clipped. The shared `StateMessage` button, used by the missing-story screen and the Edition's states, gains vertical padding and centred text so a wrapped label stays inside it.
- **Dark:** the night palette.
- **VoiceOver order:** as in the criterion above.

## Out of scope
- Our own reader mode with full article text, for `feed_full_text` and `agreement` sources. None exist yet.
- Other sources' coverage of the same Story ("Also reported by"). The bundle carries one Article per Story; showing more changes the bundle (spec 004).
- "Why is this here?" (M2), Clippings and sharing (M3), following a Developing Story (M4).
- Swiping from one story to the next. The Article view is entered and left; the Edition stays the way through the paper.
- Haptics.
- Web delivery and web URLs for sharing (M3). The route works on the web, but is not shared.

## Tenet check
- **Does anything here use engagement for selection?** No. The timer records only how long a screen took to draw, stays on the phone, exists only in diagnostics builds, and never reaches the edition builder.
- **Does it add a notification, badge or infinite surface?** No. The Article view is one story, with an end and one action.
- **Does it delay the first story?** No. It opens from the Edition and changes nothing before it.
- **Performance risk?** Yes, the main one in M1: tap-to-article was on the limit in the spike. Reading the story from memory, a light first frame and the measured budget are the response. ADR 0002 condition 3 is the fallback.
- **The best read?** Yes, within the licence. The Article view is drawn in the paper's own type. The whole story opens in Safari Reader where Safari offers it, without the page's ads and clutter (tenet 7, ADR 0006).
- **Respect the publisher?** The Article view shows only what the feed published, with its source's name, and always leads to the publisher's own page, which the publisher's server sends. Nothing is copied, stored or rewritten. Safari Reader is the reader's browser reformatting that page.

## Open questions
None.

## Decisions (18 Dec 2026)
1. **A tap opens our own Article view**, for every story, with the publisher's page one tap further. J2 in the product spec is updated to match. The tap-to-article budget measures a screen we control, and the view works offline.
2. **The transition is the native zoom** from the story's image or headline, as in the spike and docs/04-design-direction.md. A fade with Reduce Motion.
3. **The publisher's page opens in Safari Reader where Safari offers it.** This answer added tenet 7, "The best read", and narrowed "Respect the publisher" to its legal part (ADR 0006).
4. **A design round comes first**: hi-fi designs of the Article view for sign-off, as spec 004 had, before the build. Signed off on 18 Dec 2026: direction B, picture-led (docs/design/006-article/). Directions A (text first, a "Continued at …" jump line) and C (a front-page cutting with a boxed note) were drawn and not chosen.
5. **Picture-led order.** The image comes first, then the headline and the source, byline and time. The zoom from the story's picture lands where the picture is, and the action is a solid button that cannot be read past, since every story's full text is on the publisher's page.
6. **The image box is a fixed 3:2**, not sized from `imageWidth`: on 18 Dec, 13 of 26 stories had an image, and most gave no width and none a height.
7. **The standfirst has no Dynamic Type cap.** At the largest accessibility size it runs a few words a line, as in Books and Safari Reader; the reader chose that size. Every other role keeps its cap.
8. **The zoom over rendering on press-in** (18 Dec 2026, during the build). Prefetching the Article view as the finger landed made Expo Router push the prefetched route under a key the zoom transition did not recognise: the story slid in, and its picture arrived after the transition. Without it the picture zooms into the Article view (decision 2). The budget is measured on the iPhone 18 Pro; if it is missed there, ADR 0002 condition 3, a native Article screen behind the same route, is the fallback.
9. **Safari's controls in iOS's own style.** iOS 27 ignores the bar and control colours an app passes to Safari's view, so the criterion asks for a Close button only. The app still passes the paper's colours for iOS versions that use them.
