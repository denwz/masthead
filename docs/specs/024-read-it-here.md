# 024 — Read every story here

Status: Approved by Deniz, 31 Dec 2026, for every source.
Milestone: before the first public beta
Design: the page of spec 014, already approved. A private drawing shows a story fetched this way in it.

## Why

Most stories stop after a few lines, and a button opens the publisher's page (J2). That is Safari inside Slowpaper, but it feels like leaving, often with ads, a cookie question or a request for money.

**Who has it, and how we know:** Deniz, 31 Dec 2026: "lets not get the user out the app to read stuff". That others mind is a guess.

**What we tried** that day: 67 story pages of 22 sites, fetched as a phone would, without running their scripts. Spec 014's converter took 42, though one lacked half its text and some held a stray line such as "Read also". It refused 25: 20 over a picture's caption, which we can solve, 3 over an audio player and 2 over a table. Another 30 were refused, gone or out of reach of the test machine, the BBC's and The New York Times's among them. No page was marked as not free, so that rule is untested.

## What to build

1. **Tap a story and read on.** The whole text follows the standfirst, in the paper's own type, for every source: ours, suggested sites, the reader's own and parked pages. A parked link that works only once can be used up by that tap. A parked page opens from the paper and from the list of parked pages, under its title, its summary and the day it was parked. One that can't be read here, such as a video, has a button that says "Open it at" and the site. Only a page that is parked opens this way, so a link from elsewhere can't make the phone ask for one.
2. **The text comes from** our own file where the licence allows it (spec 014), else from the story's page. The phone asks for that page when the reader opens the story, with the limits of spec 017: no cookie, no login, no scripts.
3. **Whole or not at all.** For a video, a table, a refusal, a text that is shorter than the feed's or breaks off, a part that would be missing between or just after the story's lines, also one that the page hides or a script fills, a story in several pages, a page that asks to sign in, pay or allow something, or one marked as not free, today's button stays and Safari opens inside the app. Under 80 words, a text counts as whole only when the page's own data confirms it. The marks are `isAccessibleForFree: false` in the page's data for search engines, and `article:content_tier` when it says locked or metered. A paywall without a mark, or a meter that counts visits, can be missed; such a site goes on the list of item 4.
4. **The publisher keeps a say.** Some were told that their stories open on their own site. Theirs keep the button until they agree to this, also when a reader added the feed. So do the stories of a site that lets others print them whole on conditions that the app doesn't meet. One who asks us to stop gets the button back by the next morning. That takes a second list beside spec 017's: headlines yes, whole stories no. The story pool and every Edition carry it.
5. **An honest end:** the author where the page names one, the licence of the text where the page's head or its last footer or its publisher's terms name one (one inside a story can be a picture's, and one beside "All rights reserved" an icon's), where the story first appeared (for a parked page, which can be a copy, only the site it is from), that the phone fetched it, that pictures are left out, and "See it at …". Where a licence wants every author named and the page names none, the button stays.
6. **For this reader, now.** Text from a page isn't saved and never reaches our server. Where a publisher requires its visit counter with its text, the phone asks for that one small picture too, once each time the story is opened whole, without a cookie. When the page doesn't name the counter, the button stays. Its server then sees the phone's address, as the page's does, and the privacy policy says so.
7. **Locked until there is advice.** A build setting turns this on, and it is off unless set. Only a build profile for Deniz's own devices sets it. A check in CI fails when any other profile does.

**Look and feel:** you keep scrolling, and the story is there. While it comes, one line says "Getting the rest from Global Voices…". Nothing above it moves.

**What it costs publishers:** they see a visit from the phone, but their ads don't run, and neither do their visit counters, but for those of item 6. So [ADR 0011](../adr/0011-read-the-story-here.md) and tenet 8 change with this spec. Specs 006, 014, 017, 021 and 022, docs/02 §5 and §8, `docs/SECURITY.md` and the website's legal texts, in words Deniz approves, change with the code.

## Acceptance criteria

- [ ] **Read here.** Given 60 saved pages of at least 20 sites, checked by hand, then at least 50 are printed, none of them cut short, and at most 5 with a line that isn't the story's.
- [ ] **Not here.** Given a story marked as not free, a login page, a refusal or a publisher on the list, then none of its page is printed and the button is there. A listed publisher's page isn't even asked for.
- [ ] **Private.** Given any story opened, then our server gets no request, the site gets one at most, its counter one where item 6 asks for it, none with a cookie, and no text from a page is in a saved file or a log.
- [ ] **Locked.** Given a build for outside testers or the App Store, then every story has today's button and no page is asked for.
- [ ] **Hostile.** Given a page that is huge, slow, redirecting for ever or full of scripts, then nothing runs, no address in the home network is asked, and the button is there within five seconds.
- [ ] **Fast.** Tap-to-article stays within 100 ms. On a real iPhone on Wi-Fi, 10 of 20 saved links have their text within a second. `pnpm budget` passes.

**How we'll know it worked:** Deniz reads the paper for a few days and hardly needs the button. The app counts nothing.

## States

Loading: the line above. Error: the button. Offline: stories from our own file are whole, others as today. Web: the button. Largest text, dark and VoiceOver: as in spec 014.

## Out of scope

Reading offline, pictures inside stories, signing in to a newspaper, translating, summarising, reading pages on our server, and taking whole stories from the feeds that the phone fetches.

## Tenet check

- Engagement used for selection? No. Notification, badge or infinite surface? No.
- Delays the first story? No, a page is asked for only after a tap.
- Respects the publisher? Credit, link, no paywall, out on request; but no ads, and seldom a counted visit (ADR 0011).
- Performance risk? Yes, reading a big page on the phone. Step 1 tests it.

## Decisions

- **Deniz, 31 Dec 2026, by card:** build it, for every source. The other choices were to keep the button for sites that we suggest, and to leave everything as it is. Later that day, also by card: load a required visit counter.
- **Ours, told to Deniz the same day:** the lock of item 7, until someone qualified has looked at it, with the questions of specs 017 and 022. Apple reviews the first build for outside testers too, and asks that an app is specifically permitted to show what it takes from others (guidelines 5.2.1 and 5.2.2).

## Building order

1. Reading a page in the app's own JavaScript, as text, so nothing on it can run. Mozilla's Readability finds the story. With the small page model that comes with it and spec 017's tag reader, a trial took about 56 KB and gave practically the same text as a browser's page model on 58 of 67 pages. It needs one new JavaScript package and no native code. In the phone's engine, on a cloud machine, half of the pages took 55 ms or less and the slowest half a second. A phone isn't measured yet.
2. The page of a story, with the lock and the second list, then parked pages.
3. The website's words, before anyone but Deniz gets a build with this.
