# Launch plan: Slowpaper 1.0

Status: **Draft, 20 Dec 2026.** Decisions 1 to 4 were made on 20 Dec 2026. Dates are targets, not promises; the steps that only Deniz can take set the pace.

## Decisions

1. **1.0 is what's built, plus the launch essentials.** M1 (Read) and M2 (Edit) are in. The M3 and M4 features (Letters in the app, Clip & share, Share your paper, the web reader, Back Issues, the Weekend edition, Follow a story) come as updates after launch. This moves the App Store launch from after M4 to after M2 (product spec §9).
2. **Free at launch.** The paid tier stays in M5. Only the Free Apps agreement is needed in App Store Connect.
3. **Worldwide, in English.** Every reader's paper must arrive in their own morning, wherever they are. Today every Edition prints at 06:30 London time, so this needs a new spec (010).
4. **A morning notification, opt-in and local.** At most one a day (tenet 3), scheduled by the phone itself, so nothing about the reader goes to a server (tenet 9).
5. **The public beta waits for a fuller, warmer paper** (Deniz, 25 Dec 2026). After testing the app on an iPhone, Deniz found the paper too empty. So three things come before the beta: more news in the paper (spec 015), a warmer look (spec 016, its first step) and adding your own sources (spec 017). Mid January no longer holds.
6. **The iPad's wide page comes before the App Store** (Deniz, 26 Dec 2026), for every reader and not as a paid extra: one page of three to five columns (spec 019). Only the shelf's repair on its side comes before the beta.

## Where we are

| Area | State |
|---|---|
| Specs 000, 001, 003 to 009 | Shipped: the Edition, delivery, the Article view, Starter Papers, "Why is this here?", editing your own Paper |
| Spec 002, seed sources | Building: the measurement week runs on hourly ingest since 19 Dec and ends about 26 Dec. Its results decide ADR 0003 (images) and ADR 0004 (backend) |
| The name | Slowpaper, renamed everywhere in denwz/masthead#31 (docs/naming-ledger.md) |
| Open PRs | #27 (Today's Document for weekend Archives), waiting for review |
| On a real iPhone | Never measured since spec 000; no TestFlight build yet |
| Missing for any store | App icon, privacy policy, support page, store listing, screenshots |

## What's left to build

In this order. Each item is a spec with a design round where readers see something, built and merged like specs 004 to 009.

1. **Spec 010, Your morning, wherever you are** (decision 3). The largest item.
   - Starter Papers and the story pool are printed for each timezone's morning, not once for London.
   - An Edition carries the reader's own date.
   - The reader can choose a delivery time (J3), for Starter Papers and their own Paper alike.
   - Delivery's 99%-on-time target (product spec §7) then holds for every timezone, and the late alarm watches each of them.
2. **Spec 011, The morning notification** (decision 4). Opt-in from the end of the Edition or the settings, a local notification at the delivery time, one line in the paper's voice, never a count or a badge.
3. **Spec 012, Launch essentials.**
   - The app icon (design round). The launch screen stays the plain paper colour, as Apple advises (spec 012).
   - An About page: version, credits, privacy, and "Write to the editor", which opens an email to the support address. In-app Letters stay in M3. There is no settings page: the delivery time (010) and the notification (011) share a sheet at the end of the Edition.
   - "Make it yours" at the end of the first day's Edition (J1, step 4), which leads new readers to the editor.
   - Release settings: version 1.0.0, `ITSAppUsesNonExemptEncryption` set to false (HTTPS only), the diagnostics screen left out of App Store builds (spec 005 already does this).
   - A still first launch. Today, with no Paper chosen, the shelf slides in over an empty page. It should be the first page the reader sees, already in place when the splash screen goes. The likely cause: the home route draws nothing and redirects to `/shelf`, and that move is animated.
4. **Spec 013, Slowpaper on the web.** A small site at slowpaper.app with what the stores require: a home page, the privacy policy, a support page with the contact address, and the terms of use. Static pages, no tracking.
5. **Closing spec 002.** The week's results in docs/spikes/002-results.md, ADR 0003 on images (today they load from the publishers' own hosts), ADR 0004 on the backend, and any source the results drop.
6. **Hardening on real phones.**
   - ADR 0002's conditions on an older iPhone through TestFlight: tap-to-article and scrolling.
   - A full VoiceOver and largest-text pass over every screen.
   - Offline, airplane mode and a full phone.
   - Crash reports through Apple (TestFlight and Xcode Organizer), with no third-party SDK, against the 99.8% crash-free target.
7. **Spec 021, Your whole morning in one paper**, steps 1 and 2: links the reader parked, and the day from their calendar. Before the public beta, with the privacy policy and App Privacy answers that go with them.
8. **The store listing**, drafted for Deniz to submit:
   - name "Slowpaper: Daily Newspaper" (Deniz, 28 Dec 2026), a subtitle, a description, keywords and promotional text;
   - iPhone 6.9" and iPad 13" screenshots, taken from the simulator by Maestro;
   - answers for App Privacy (declare the IP addresses in the storage host's log: spec 013, decision 2), the age rating questionnaire and export compliance;
   - review notes that explain the licence evidence for every source that our server fetches, and how suggested sites work (spec 022).

## What only Deniz can do

| When | Step | Why it matters |
|---|---|---|
| Now | Enrol in the Apple Developer Program ($99 a year). Choose individual or organisation: an organisation needs a D-U-N-S number and can take weeks; the seller name shows on the store | Nothing goes to TestFlight or the App Store without it |
| Now | Create an Expo account and run `npx eas-cli login`, then `eas init` in apps/reader | EAS builds and submits |
| Now | In App Store Connect, create the app "Slowpaper" with the bundle ID `app.slowpaper.reader` | Reserves the name |
| Now | Register slowpaper.app, and set up an email address on it for support (for example editor@slowpaper.app) | The site (spec 013), the privacy policy and the support address |
| Before the public beta | A trademark search for Slowpaper in USPTO, EUIPO and UK IPO, classes 9 and 41 | The naming ledger found nothing in a web search only |
| Before the public beta | Move the Supabase project to the Pro plan ($25 a month) | Free storage egress runs out at a few hundred daily readers: each reader fetches an Edition, and readers of their own Paper fetch the 270 KB story pool |
| Before the token expires | Replace the GitHub token in Supabase Vault (README, "Delivery", step 4) | Otherwise delivery falls back to GitHub's late schedule |
| Each design round | Sign off the designs for 010, 011, 012 and the icon | As for every spec so far |
| Each TestFlight build | Read the paper on your own iPhone for a few mornings and report what feels off | The only real-device check |
| Launch | Review the store listing and the privacy policy, then submit for review and release | Outward-facing and in your name |
| Any time | Review PR #27 | Weekend Editions of The Culture Review and The Morning Brief |
| Optional | Rename the GitHub repository and the Supabase project to slowpaper | Cosmetic. The dispatch function and the token's scope then need updating |

## Sequence

| Phase | Target | Claude builds | Deniz does |
|---|---|---|---|
| 1. Ready to build | by 27 Dec | Merge the rename. Draft spec 010 and start its design round. The icon's design round. Close spec 002 when the week ends | Apple enrolment, Expo account, slowpaper.app and the support address |
| 2. Internal TestFlight | early Jan | The first TestFlight build of what's merged. Build specs 010 and 011 | App Store Connect app, read the paper on your iPhone |
| 3. Public beta | Once specs 015, 016 (first step) and 017 are in (decision 5); the date is set then | Specs 012, 013, 015, 016 and 017, hardening, the listing drafts. External TestFlight needs Beta App Review, a privacy policy URL and a feedback address | Trademark search, Supabase Pro, invite readers |
| 4. App Store 1.0 | About two weeks after the beta starts, and not before the iPad's wide page is in (decision 6) | Fix what the beta finds. Spec 019. Final screenshots | Submit, answer App Review, release |

## Risks

- **App Review on content rights** (App Store Review Guideline 5.2). Slowpaper shows headlines, excerpts and pictures from publishers' feeds and links to their pages. Every source that our server fetches has licence evidence in the catalogue (spec 002), and the review notes will point to it. News sites that the app suggests (spec 022), and their pictures, don't have that, so they need advice before the App Store (ADR 0010).
- **The age rating.** Publishers' pages open in Safari inside the app, which the questionnaire may count as web access and rate higher. Answer it honestly once the questions are in front of us.
- **Delivery around the world** changes how Editions are built and stored, and every timezone adds runs. Spec 010 has to keep the hosted costs and the on-time target.
- **Thin papers.** Spec 015 fills most Sections, from a small number of publishers. Its counts come from Christmas week and are checked again in January. Sport stays thin, and there is no Sports Pages until a permitted source of sport news is found (spec 007, decision 2).
- **One maintainer.** The late alarm, the expiring token and the Supabase plan all need someone to watch them. The README's "Delivery" section is the runbook.
