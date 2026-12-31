# 021 — Your whole morning in one paper

Status: Steps 1 and 2 are being built. Steps 3, 4 and 5 wait for answers of Deniz's (see Decisions).
Milestone: before the first public beta
Design: private sample pages of the whole, and a clickable version that is being made. Until Deniz has chosen from it, the place and look of steps 1 and 2 can change.

## Why

A printed paper held more than news: the weather, the day's dates, a puzzle, a page you had cut out to read later. Slowpaper prints only what comes from feeds. The links you save during the day pile up elsewhere, and your own day is in another app (J2, J3).

**Who has it, and how we know:** Deniz, 31 Dec 2026: "Everything that I need to prepare for my day", with parked links, "your own day in it" and the daily news, made on demand or at a time the reader sets, and "not too much". That others want this is **a guess**.

**The check is the real thing.** After step 2, Deniz reads it for a week. We go on if Deniz opens it before any other news app on five of seven mornings, opens at least half of the parked links, and looks at the day in it on five. A step that isn't used goes out again. Building the next step doesn't wait for this.

## What to build

Five steps. Each can be merged alone and is off, or empty, until the reader uses it. All of them work in every paper, ready-made or the reader's own, except "Print a paper now".

**1. Parked.** In Safari or another app: Share, then Slowpaper. A small sheet says "Parked for your next paper", and you stay where you were. In the app you can also paste a link.
- The next paper prints them in a Section called Parked, after the front page, at most ten, oldest first. A line at the top of the paper says how many.
- Each is a title, the site's name and the day you parked it. A tap opens the page as other stories open, in Safari's reader where Safari offers it.
- They are printed once, so no pile grows. "Keep for the next paper" brings one back. A list at the end of the paper holds what waits and the last 30 days, so nothing is lost by missing a morning.
- **What we may show:** the title and the site, never a picture, a summary or the text. Safari hands over the title. Many other apps hand over only an address, and links in newsletters often run through a counting address that names neither site nor title. For those, the phone opens the page once, follows it to the real address and reads its title, nothing else, as safely as spec 017 looks for a feed. If that fails, the paper prints the address.

**2. Your day.** At the top of page one, under the date: today's appointments, time and title only, at most five, then "and 2 more". All-day entries such as birthdays come first.
- The reader turns it on, then ticks the calendars to use. None is ticked for them, so a work calendar stays out unless chosen.
- iOS has no permission for reading alone: it asks for [full access](https://developer.apple.com/documentation/eventkit/accessing-the-event-store). Our code only reads, and the page says so before iOS asks.
- Appointments are read when the paper opens. They are not saved in the paper, not logged and never leave the phone.

**3. A paper when you want it.** The Delivery time page gets the days of the week. Today's setting, every day at one time, stays the start. In the reader's own Paper, "Print a paper now" at the end makes one at once, from the stories and links that came since the last. The next regular paper repeats none of them. After a gap the paper reaches back three days at most, because that is what our story pool holds.

**4. The weather.** One line in Your day: today's high and low and the chance of rain, for a town the reader types, asked once for each paper. We never ask for the phone's location. It comes from [Apple's WeatherKit](https://developer.apple.com/weatherkit/get-started/): 500,000 requests a month are included in the Apple membership we have, enough for about 16,000 daily papers. Apple's mark and its link to sources must stand beside it.

**5. The back page.** One sudoku a day, with yesterday's solution under it. A script makes a year of them once, a test proves that each has one solution, and they ship inside the app. So it takes no daily work, no rights and no network. No timer, score or streak. The reader turns it on.

**The news stays as it is.** Readers already set how many stories a Section holds in their own Paper. **Newsletters** need nothing new: one with a feed is a source (spec 017), and a single story from any newsletter can be parked.

**Look and feel:** page one is your day in a few lines, then the news. Then Parked, the Sections, the puzzle, the end. The first headline still shows on the first screen.

## Order, and what each step needs

| Step | New native code | Needs its own yes from Deniz |
|---|---|---|
| 1a. Parked in the paper, with "Paste a link" | No | |
| 1b. The share button | Yes | An addition to our Apple account: an ID for the share button and a storage group it shares with the app. Free |
| 2. Your day | Yes | |
| 3. Days, and "Print a paper now" | No | |
| 4. The weather | Yes | WeatherKit switched on in our Apple account. Free up to the limit above |
| 5. The back page | No | |

**Deniz can try steps 1 and 2 first in the simulator on the Mac,** share button and calendar included, with no build or account change. Then both go into one TestFlight build, whose build and upload each need a yes as always. Parked comes first because it brings something new into the paper every day.

**No step needs money, a database change, a new news source or anything new on our server.**

**Privacy policy and the App Privacy answers** change before a build with that step reaches anyone but Deniz, in words Deniz approves: parked links and their titles stay on the phone, and a site may see the phone when its title is read (step 1); the calendar stays on the phone (step 2); Apple gets the town (step 4).

## Acceptance criteria

- [ ] **Parked.** Given a link shared from Safari, one from an app that hands over only an address, and one pasted, then the next paper prints each once with title and site, and later papers only what was kept. Given twelve, then ten are printed and two wait.
- [ ] **Never lost.** Given links parked while the app is closed, offline or restarted, then they are in the next paper.
- [ ] **Your day.** Given two ticked calendars and one that isn't, then only the two show, also after a change in the calendar and across time zones. Given permission refused or taken back, then the paper prints without them and the setting says why.
- [ ] **Private.** Given any parked link or appointment, then our server gets the same requests as without it, checked by a test. No appointment is in a saved file or a log.
- [ ] **When you want.** Given Mondays and Fridays, then papers and notifications come only then. Given a paper printed at noon, then tomorrow's repeats none of its stories.
- [ ] **Weather.** Given no answer from Apple within a second, then the paper opens without the line.
- [ ] **Unchanged.** Given a reader who uses none of it, then the paper is the same as before.
- [ ] **As fast.** The first story comes no later than before, every tap answers within 100 ms, and `pnpm budget` passes.

## States

Loading: the paper never waits for a title, the calendar or the weather; what is late stays out. Empty: no links, no Parked; no appointments, "Nothing in your calendar today." Error: as in the criteria. Offline: everything but the weather and pages that weren't opened. Largest text: the parts stand under each other. Dark: the night palette. VoiceOver: date, your day, news, Parked, puzzle. Tablets: your day beside the nameplate's row where it fits. Web: no share button, calendar or weather.

## Out of scope

Mail, tasks, work tools, location, share prices, horoscopes, AI summaries, an email address for newsletters and whole newsletter issues (we would have to store mail and need the publishers' yes), saving the text of parked pages, tags or folders, importing from other apps, different times on different days, and other puzzles.

## Tenet check

- Engagement used for selection? No. Whether a link was opened changes nothing.
- Notification, badge or infinite surface? No. Parked has a limit and empties itself.
- Delays the first story? No, see "As fast". Your day takes a few lines above it.
- Respect the publisher? Title, site and link only.
- Performance risk? Little: a small file for the puzzles, and short reads on the phone.

## Decisions

- **Deniz, 31 Dec 2026: "love the idea", "lets start building".** What was asked for: steps 1 and 2, and that the phone may open a parked page once to read its title.
- Ours, for Deniz to change: parked pages are printed once, with "Keep for the next paper"; the reader ticks the calendars; a refused permission leaves a complete paper.

**Open, for Deniz, before steps 3 to 5:** how many stories a paper should hold and whether the reader can go on to more, how we know that the news is relevant, local news, whether the weather may use the phone's location, which controls the reader gets, whether the whole app should change to fit this paper, and what else belongs in it, a sudoku included.
