# 012 — Launch essentials

Status: Draft
Milestone: Launch (docs/06-launch-plan.md, item 3)
Design: picked (decisions 2 and 3), in [docs/design/012-launch-essentials](../design/012-launch-essentials).

## Why

Slowpaper can't go on sale yet, and its first minute has two rough edges.

| Problem | Who has it | How we know |
|---|---|---|
| The app has no icon | Everyone who installs it | Fact: `app.json` names none |
| No privacy policy in the app, and no way to write to us | Readers and App Review | Fact: not in the code. Apple [asks for both](https://developer.apple.com/app-store/review/guidelines/) (1.5 and 5.1.1) |
| The shelf slides in over an empty page | Every new reader | Seen (launch plan). The cause is a guess: the home route draws nothing and redirects |
| New readers don't notice they can edit the paper | New readers (J1, step 4) | **A guess.** Cheapest check: ask five beta readers, without a hint, to change something in their paper |

## What to build

1. **The icon**: an S as steam over a cup (decision 3), in iOS's light, dark and tinted looks.
2. **About Slowpaper**, a page with the version, "Write to the editor", links to the privacy policy and terms (spec 013), and credits for the typefaces and open-source code. A quiet link opens it from the end of the Edition, the foot of the shelf, and the page that says the presses jammed.
3. **"Write to the editor"** opens an email to the support address, with the app and iOS versions in the text, where the reader can delete them. The page also shows the address.
4. **"Make it yours"**: a heading and one line above "Edit this paper", at the end of the first day's Edition only. It is part of the page, not a pop-up.
5. **A still first launch**: the first page (the shelf until spec 021, step 6) is in place when the splash screen goes.
6. **Release settings**: version 1.0.0, and `ITSAppUsesNonExemptEncryption` false once Deniz confirms it.

**Look and feel:** the back page of a newspaper. Small, plain, in the paper's own type, with nothing asking for attention.

## Acceptance criteria

- [ ] **Icon.** Given each look, then the Home Screen, a notification and Settings show it, and it is recognisable at the smallest size.
- [ ] **About.** Given a new install, when the reader follows the link on the shelf, then the version, the address and both links are there, and each opens.
- [ ] **No mail app.** Given none is set up, when the reader taps "Write to the editor", then the page says so and the address can be copied.
- [ ] **Make it yours.** Given a reader's first Edition, then it shows at the end. Given the next day's Edition, or a Paper of their own, then it doesn't.
- [ ] **Still.** Given a fresh install, when the launch is recorded, then no frame shows an empty page or a moving shelf, and the first story comes no later than before.
- [ ] **Release build.** Given the `production` profile, then the version and the encryption answer are set, and the diagnostics and specimen screens can't be opened.
- [ ] **Small.** The iOS bundle stays under 2.6 MiB. It is at 2.37, so full licence texts ship as a file outside it.

**How we'll know it worked:** App Review raises nothing about these items, and at least four of five beta readers find the editor and the support address unaided. The app counts nothing, so we ask them.

## States

No loading or empty state: the page is part of the app. Error: a link that can't open says so. Offline: only the policy and terms need a network. Largest text wraps, dark is the night edition, and VoiceOver follows the reading order.

## Out of scope

- **A settings page**, though the launch plan lists one. The delivery time and the notification already share a sheet at the end of the Edition (specs 010 and 011), and there is nothing else to set.
- **Launch screen artwork**, also in the plan. [Apple advises](https://developer.apple.com/design/human-interface-guidelines/launching) against logos there, so the plain paper colour stays.
- Letters inside the app (M3), a list of sources and licences, and the website and its texts (spec 013).

## Tenet check

- Engagement used for selection? No.
- Notification, badge or infinite surface? No. "Make it yours" shows on one day only.
- Delays the first story? No, and the "Still" criterion checks it.
- Performance risk? Only the bundle size.

## Open questions

1. Leave out the settings page and the launch artwork, as above?
2. Which support address? It has to work before the beta.
3. Does the app use only standard encryption? Yes (Deniz, 24 Dec 2026): it reaches the network over HTTPS through iOS, and we found no encryption of its own. Ask again when a library brings its own encryption.

## Decisions

1. **The icon is the old newspaper letter S** (Deniz, 24 Dec 2026): the S of UnifrakturMaguntia, the nameplate's typeface, over a heavy rule. A small front page and a half sun on two lines were the other directions.
2. **The About page and "Make it yours" are centred, with the name on top** (Deniz, 24 Dec 2026), like the end of the Edition. A left-aligned list and a table with labels were the other drawings.
3. **The icon is an S as steam over a cup** (Deniz, 31 Dec 2026), cream on the wine red of spec 026. It replaces decision 1. An old newspaper S, a snail with an S on its shell and a curly S were the other directions. The S is drawn after Metamorphous (OFL).
