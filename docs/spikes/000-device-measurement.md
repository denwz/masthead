# 000 — Measuring the spike on a real iPhone

How to get the numbers for P1, P2, P3 and P5 in [spec 000](../specs/000-m0-performance-spike.md). Record them in [000-results.md](000-results.md).

## 1. One-time setup (yours to do)

1. **Sign in to Xcode** with your Apple ID: Xcode → Settings → Accounts → +. A free Apple ID is enough for installing on your own phone (the app expires after 7 days); a paid Developer Program team is needed for TestFlight later.
2. **Plug in the iPhone** (at least 3 years old, e.g. iPhone 13 or SE 3rd gen) with a cable, unlock it and tap **Trust This Computer**.
3. **Turn on Developer Mode** on the phone: Settings → Privacy & Security → Developer Mode → On, then restart the phone when asked.
4. Check the Mac sees it:

   ```bash
   xcrun devicectl list devices
   ```

   The phone should be listed with Reality `physical`.

## 2. Build and install

From `spikes/edition-spike/`:

```bash
npx expo run:ios --configuration Release --device
```

Pick the phone when asked. On first run Xcode may ask you to choose a signing team: open `ios/editionspike.xcworkspace`, select the app target → Signing & Capabilities → Team, then run the command again. If the bundle ID `app.masthead.editionspike` is taken, change `ios.bundleIdentifier` in `app.json`.

On the phone, the first launch may be blocked until you trust the developer: Settings → General → VPN & Device Management → your Apple ID → Trust.

Release builds have no dev menu and no Metro, so they show real performance.

## 3. Measurements

Run each measurement 3 times and record the median. Close other apps first; keep the phone at normal temperature and not in Low Power Mode.

### P3 — cold start ≤ 1.5 s
1. Xcode → Open Developer Tool → **Instruments** → template **App Launch**, target the phone and *Edition spike*.
2. Record, let the front page appear fully (masthead, lead image, first stories), stop.
3. Read the time from process start to first frame with content. Note: images come from the network in the spike, so judge "drawn" on text and layout, and note image arrival separately.

### P1 — scrolling ≤ 1% dropped frames
1. Instruments → template **Animation Hitches**.
2. Record while scrolling the whole edition top to bottom at a natural reading pace, then flick fast twice, then scroll back to the top.
3. Record the hitch time ratio and any hitches over 33 ms. Repeat once in the night edition.

### P2 — tap → article ≤ 100 ms, smooth transition
1. Record the screen at 240 fps with a second phone (slow-motion video), or use Instruments **Animation Hitches** while opening and closing five stories with photos.
2. Count frames from finger contact to first visible change (≤ 24 frames at 240 fps = 100 ms).
3. Note whether the **zoom transition** runs (story photo grows into the article photo). It is iOS 18+ only and could not be confirmed in Expo Go.

### P5 — VoiceOver
Settings → Accessibility → VoiceOver on, then swipe right through the front page.
- Expected order: masthead, date and issue, lead story (headline, source, read time as one item), the two-up stories, "Inside today" entries, then the first section header.
- Each story should be one stop, announced as a link.
- Note anything read twice, skipped or in the wrong order.

### P4 — typography side by side
After the numbers, compare the article view against a native SwiftUI screen of the same story at the same size (to be built as a small reference app). Judge it by eye on the phone, not from screenshots on a monitor.

## 4. Results template

| # | Run 1 | Run 2 | Run 3 | Median | Pass? | Notes |
|---|---|---|---|---|---|---|
| P1 hitch ratio |  |  |  |  |  |  |
| P2 tap → visible (ms) |  |  |  |  |  |  |
| P3 cold start (s) |  |  |  |  |  |  |
| P5 VoiceOver | | | | |  |  |

Device: ______ · iOS: ______ · Build: Release, commit ______
