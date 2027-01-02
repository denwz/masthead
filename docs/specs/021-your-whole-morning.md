# 021 — Your whole morning in one paper

Status: Steps 1, 2, 3 and 6 are built. Step 4 is being built, and needs WeatherKit in our Apple account before it can go on a real iPhone. Step 5 became spec 023.
Milestone: before the first public beta
Design: private sample pages of the whole, and a clickable version that is being made. Until Deniz has chosen from it, the place and look of steps 1 and 2 can change.

## Why

A printed paper held more than news: the weather, the day's dates, a puzzle, a page you had cut out to read later. Slowpaper prints only what comes from feeds. The links you save during the day pile up elsewhere, and your own day is in another app (J2, J3).

**Who has it, and how we know:** Deniz, 31 Dec 2026: "Everything that I need to prepare for my day", with parked links, "your own day in it" and the daily news, made on demand or at a time the reader sets, and "not too much". That others want this is **a guess**.

**The check is the real thing.** Deniz decides from sample editions and then by using steps 1 and 2, and building never waits for it. What we look for: Deniz opens it before any other news app, opens at least half of the parked links and looks at the day in it. A step that isn't used goes out again.

## What to build

Six steps. Each can be merged alone and is off, or empty, until the reader uses it, except step 6, which every new reader sees. All of them work in every paper, ready-made or the reader's own, except "Print a paper now".

**1. Parked.** In Safari or another app: Share, then Slowpaper. A small sheet says "Parked for your next paper", asks nothing and closes itself after two seconds, and you stay where you were. With VoiceOver or Switch Control it waits for "Done". In the app you can also paste a link.

- The next paper prints them in a Section called Parked, after the front page, at most ten, oldest first. A line at the top of the paper says how many.
- Each is a title, the page's own one-line summary when the phone could read it, the site's name and the day you parked it. A tap opens the page as other stories open: read in the paper where spec 024 allows it, else in Safari's reader where Safari offers it.
- **"The next paper" is the first one opened on a date that no paper was opened for yet.** What is parked after that waits for the next date. The links belong to the day and not to one Paper: a reader who turns to another Paper that day finds the same links there. Yesterday's paper, shown because today's is late or the phone is offline, takes no new ones.
- They are printed once, so the paper stays finite. "Keep for the next paper" brings one back. A list at the end of the paper holds what waits and the last 30 days, so nothing is lost by missing a morning. What waits has no limit, and the reader can take a page out. A quiet link "Parked pages" beside the others at the end opens the list, also for a reader who has parked nothing.
- **What we may show:** the title, the site and the one line a publisher gives its page for link previews and searches, as it stands there and cut at about 200 characters. Never a picture, the text, or a summary of ours. Safari hands over the title. Many other apps hand over only an address, and links in newsletters often run through a counting address that names neither site nor title. For those, the phone opens the page once, follows it to where it leads and reads its title and that line, nothing else, as safely as spec 017 looks for a feed. Where a site sends the phone on to a question about cookies or a sign-in elsewhere, the paper prints the address the reader gave, and not the title of that question.
- **A page that came with its title** isn't opened for its summary alone. Safari can hand over both, also for a site that asked us to stop: the reader's own browser gives the words, and our app asks that site nothing.
- **When:** right after a link is pasted in the app, and for shared links the next time the app runs. With no network it waits for one. Once a page was asked for its title it is never asked for that again, also when no answer came. Only a page the reader takes out and parks anew counts as a new one. A link never waits for its title: until that is known, or when there is none, the paper prints the address. A title that comes while the paper is open takes the address's place. A tap opens the address the reader gave.
- **What this tells others:** the site sees a visit from the phone. A newsletter's counting address is often made for one subscriber, so the newsletter learns that this reader followed the link, even if they never tap it in the paper. A link that works only once, such as "sign in" or "unsubscribe", can be used up. The page where links are pasted says that the page is opened.

**2. Your day.** At the top of page one, under the date and the opening line: today's appointments, time and title only, at most five, then "and 2 more". All-day entries such as birthdays come first.

- The reader turns it on under "Your day", linked at the end of the paper. All their calendars are shown from then on, also ones added later, and each can be left out on that page. So there is one switch and iOS's own question, and nothing else to answer. A work calendar shows until it is left out.
- iOS has no permission for reading alone: it asks for [full access](https://developer.apple.com/documentation/eventkit/accessing-the-event-store). Our code only reads, and the page says so before iOS asks.
- **Which day:** today by the phone's date, where the phone is now. A paper that is delivered, or printed by the reader, at 15:00 or later shows tomorrow, under "Tomorrow", until midnight, and the new today after that. Yesterday's paper, shown before the next delivery or because today's is late, also shows today, and says "Today" with the date, because the date above it is another one.
- Appointments are read as the paper is printed, so nothing below them moves later, and again each time the reader comes back to the app. They are not saved in the paper, not logged and never leave the phone. What is kept is whether Your day is on and which calendars are left out, by identifier, name and account: iOS gives a calendar [a new identifier](https://developer.apple.com/documentation/eventkit/ekcalendar/calendaridentifier) after a full sync, and a work calendar must not come back by that.
- On a new phone the choice can come along without iOS's permission. Then Your day is off until the reader turns it on there and iOS asks.
- Appointments that were cancelled, or that the reader declined, stay out. One that began on an earlier day says "Until 10:00".
- **Room:** where five entries would push the first headline off the first screen, there are two, then "and 5 more". The weather, when it is on, takes the place of one. Those still to come go before those that are over. That line shows the rest where it stands. For now that is every window lower than 750 points at the default text size, and higher ones as the text grows.

**3. A paper when you want it.** Built in two parts: the days (3a), then "Print a paper now" (3b).

The Delivery time page gets the days of the week. Today's setting, every day at one time, stays the start. One day always stays ticked.

- **Between two of those days** the last paper stays, and its end names the day of the next: "Next edition Friday 06:30." The notification comes on those days alone, at most a week ahead. Parked pages wait for the next paper.
- **A paper covers what it did:** a finished paper the 24 hours before it, the reader's own everything since the last one, as far back as our story pool holds.
- **Coming back late:** our hourly files are kept for two days (the story pool) or seven (finished papers). When the file of the reader's last delivery is gone, the newest takes its place, dated the day it was cut off. The next paper still comes on its own day, also when that is the same day.

In the reader's own Paper, "Print a paper now" at the end makes one at once, from the stories and links that came since the last. The next regular paper repeats none of them. After a gap the paper reaches back three days at most, because that is what our story pool holds.

- **It takes the last paper's place,** as every new paper does, and starts at its masthead. Parked pages of an earlier paper of that day are in it again, because that paper is gone; together they are ten at most.
- **Its date is the day's,** and the next regular paper still comes at its own time, also when the reader prints early in the morning. Printed in the last hour before the delivery time, from the stories the regular paper would hold itself, it is that paper. When the reader then moves the delivery time to before the printed paper, or flies past it, that day's paper would be older than the one they have: it doesn't come, the printed one is not called late, and the next is the day after.
- **Still finite:** our stories come in once an hour, so there is at most one new paper an hour, and no paper repeats a story of the last three days. Without a new story or a waiting page it says "Nothing new has come in since this paper. We look for stories every hour." and the paper stays. When a page waits but our stories are still the same, it says that the page waits for the next paper. Offline, or when it fails, a line under the link says so. While it prints, the link says "Printing your paper…".
- **Sites the reader added** are asked again only when our own stories are newer than the paper's, once for each hour's.
- The finished papers don't offer it: each covers a fixed 24 hours, so it would repeat stories.

**4. The weather.** One line in Your day, above the appointments: "4° to 9°. Rain is likely, 70%." No hourly forecast, map or warnings.

- **A switch on the Your day page** turns it on, beside the one for the appointments, and only then does iOS ask for the location. Both are off until the reader turns them on, and each works without the other.
- **The place** is where the phone is, so it follows the reader on a trip. Our code asks iOS for an approximate place, and only while the app is open. After a no the line stays out, nobody asks again, and the page says why. "Choose a town" takes a town instead, also from a reader who was never asked; it stays until the reader changes it or taps "Use my location" and iOS allows that.
- **Which day:** the one the appointments are for, so tomorrow in a paper of 15:00 or later.
- **The words:** the lowest and highest temperature, in Celsius or Fahrenheit as the phone is set, and the chance of rain in tens: none, unlikely below 40%, possible below 70%, likely from there. Snow is called snow.
- **The paper never waits.** The phone asks as the app opens. For a second after the paper is printed, or the reader comes back to it, room is kept free for a line of the usual length, so nothing moves when the forecast comes. Without an answer by then, or offline, the line goes out, and a later answer stands the next time they come back. What they turn on or change while the paper is open stands as soon as it is there, until they leave the app. An answer is good for an hour: then the phone asks anew when the reader comes back.
- **It comes from [Apple's WeatherKit](https://developer.apple.com/weatherkit/get-started/):** 500,000 requests a month are included in the Apple membership we have, enough for about 16,000 readers who open the app once a day. Apple's mark stands beside the line and opens the page with its sources, as [Apple's rules](https://developer.apple.com/weatherkit/data-source-attribution/) ask.
- **Who learns what:** Apple gets the approximate place, or the town and the words typed to find it. Our server gets nothing. On the phone are kept whether the weather is on, and the town; where the phone is and the forecast are never saved.
- **On a wide page** the weather alone is a line across the page. With the appointments it stands in their column.

**5. The back page** is [spec 023](023-the-back-page.md) now: games to choose from, and "Did you know" as the last thing in the paper.

**6. Open on your own paper.** A new reader gets a paper of their own instead of the shelf with four papers.

- **The first page** asks one thing: "What do you like to read about?" World, Arts and History are ticked, so one tap on "Print my paper" is enough. There is nothing else to answer, and no account.
- **The subjects** are World, Politics, Science, Space, AI, Rights online, Nature, Arts and History. On 30 and 31 December our sources filled eight of them, with two to six stories, at each of the seven hours we tried. Science had none at three of those hours, so it is offered but not ticked. Sport had one at most, so it isn't offered yet. A subject becomes a Section, in the order of the list. A source feeds one subject.
- **The paper is called "Slowpaper"** and is the reader's own from the start: "Edit this paper" changes everything in it, its name too. It is printed on the phone, as in spec 009.
- **The finished papers stay,** behind "Or read a finished paper" on the first page, and behind "Read another paper" at the end of a paper. Someone who picks one of those first isn't asked the question later: "Edit this paper" makes it their own.
- **From then on** the app opens on the paper the reader read last. A phone that has a paper of the reader's own but doesn't know which was read last opens on their own.
- **Later:** countries join the first page with spec 022, more subjects as sources for them come, and the new look with its own change.

**The news stays as it is.** Readers already set how many stories a Section holds in their own Paper. **Newsletters** need nothing new: one with a feed is a source (spec 017), and a single story from any newsletter can be parked.

**Look and feel:** page one is your day in a few lines, then the news. Then Parked, the Sections, the back page, the end. At the default text size the first headline still begins on the first screen, also on the smallest iPhone.

## Order, and what each step needs

| Step                                          | New native code | Needs its own yes from Deniz                                                                                  |
| --------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------- |
| 1a. Parked in the paper, with "Paste a link"  | No              |                                                                                                               |
| 1b. The share button                          | Yes             | An addition to our Apple account: an ID for the share button and a storage group it shares with the app. Free |
| 2. Your day                                   | Yes             |                                                                                                               |
| 3. Days, and "Print a paper now"              | No              |                                                                                                               |
| 4. The weather                                | Yes             | WeatherKit switched on in our Apple account. Free up to the limit above                                       |
| 5. The back page                              | No              |                                                                                                               |
| 6. Open on your own paper, right after step 2 | No              |                                                                                                               |

**Deniz can try steps 1 and 2 first in the simulator on the Mac,** share button and calendar included, with no build or account change. Then both go into one TestFlight build, whose build and upload each need a yes as always. Parked comes first because it brings something new into the paper every day.

**No step needs money, a database change, a new news source or anything new on our server.**

**Privacy policy and the App Privacy answers** change before a build with that step reaches anyone but Deniz, in words Deniz approves: parked links, their titles and summaries stay on the phone, and a site sees the phone when a title is read, and a newsletter's link tells the newsletter that it was followed (step 1); the calendar stays on the phone (step 2); Apple gets the approximate place or the town (step 4).

## Acceptance criteria

- [ ] **Parked.** Given a link shared from Safari, one from an app that hands over only an address, and one pasted, then the next paper prints each once, with its title or else its address, and its site, and later papers only what was kept. Given twelve, then ten are printed and two wait. Given another Paper opened on the same day, then it holds the same links.
- [ ] **Never lost.** Given links parked while the app is closed, offline or restarted, then they are in the next paper, with or without a title.
- [ ] **Your day.** Given three calendars and one of them left out, then only the other two show, also after a change in the calendar while the app was in memory, and across time zones. Given a paper delivered at 18:00, then that evening it shows tomorrow. Given yesterday's paper, then it shows today, with the date. Given permission refused or taken back, then the paper prints without them and the setting says why. Given a calendar that can't be read, then the paper says so in one line.
- [ ] **Private.** Given any parked link or appointment, then our server gets the same requests as without it, checked by a test. No appointment is in a saved file or a log.
- [ ] **Your days.** Given Mondays and Fridays, then papers and notifications come only then, and the end of Monday's names Friday. Given that reader back on a Thursday without Monday's paper, then the newest is printed with Thursday's date, and Friday's still comes. Given a reader from before this step, then their paper comes every day.
- [ ] **When you want.** Given a paper printed at noon, then it holds the stories and pages that came since the morning, and tomorrow's comes at its own time and repeats none of them. Given one printed before the delivery time, then the day's own paper still comes. Given nothing new, no network or a failure, then the paper stays and a line says why.
- [ ] **Weather.** Given it turned on and a yes to iOS, then the line is right for where the phone is, and for a town that was chosen. Given no answer from Apple within a second, then the paper stands without the line, and nothing above or below it moves after that second. Given a no, then the paper is complete, iOS isn't asked again and the page says why. Given any of it, then our server gets the same requests as without it.
- [ ] **Unchanged.** Given a reader who uses none of it, then the paper is the same as before.
- [ ] **Room.** Given a 375 x 667 and a 402 x 874 screen, the default text size, a main story with a picture and seven appointments, then the first headline begins on the first screen.
- [ ] **Your own first.** Given a new install, then the first page is there when the splash screen goes, one tap prints a paper from the ticked subjects, and the next launch opens on it. Given a phone that can't save it, or has no network, then the page says so and nothing is lost. Given a reader from before this step, then their paper opens as it did.
- [ ] **As fast.** The first story comes no later than before, every tap answers within 100 ms, and `pnpm budget` passes.

## States

Loading: the paper never waits for a title or the weather; the phone's calendar is read as the paper is printed. A late title takes the address's place; late weather stays out until the reader comes back. Empty: no links, no Parked; no appointments, "Nothing in your calendar today." Error: as in the criteria. Offline: everything but the weather and pages that weren't opened. Largest text: the parts stand under each other. Dark: the night palette. VoiceOver: date, opening line, your day, news, Parked, puzzle. Tablets: your day under the nameplate, across the page. Web: no share button, calendar or weather.

## Out of scope

Mail, tasks, work tools, share prices, horoscopes, AI summaries, an email address for newsletters and whole newsletter issues (we would have to store mail and need the publishers' yes), saving the text of parked pages, tags or folders, importing from other apps, and different times on different days.

## What changes elsewhere

With step 1: "Parked link" in docs/02 §1, next to Clipping, which is an article cut out to keep or share and not one to read tomorrow; a row in docs/SECURITY.md for the pages the phone opens for a title. Spec 002's "article pages are never fetched" stays true for our server. With step 2: the calendar in docs/SECURITY.md. With step 4: the place, there too. The launch plan names both under what is left to build.

## Tenet check

- Engagement used for selection? No. Whether a link was opened changes nothing.
- Notification, badge or infinite surface? No. A paper prints ten parked links at most, once.
- Delays the first story? Not for a reader who has a paper: see "As fast". A new reader's own paper is printed after one tap, and a finished paper is two taps away instead of one. Your day takes a few lines above the first story, and is read from the phone in the moment the paper is printed.
- Respect the publisher? Title, site, link and the publisher's own line, never rewritten.
- Performance risk? Little: short reads on the phone.

## Decisions

- **Deniz, 31 Dec 2026: "love the idea", "lets start building".** What was asked for: steps 1 and 2, and that the phone may open a parked page once to read its title.
- **Deniz, 31 Dec 2026, yes:** a parked link may print the page's own one-line summary as well as its title, and the app opens on the reader's own paper instead of the shelf with four papers.
- **Deniz, 31 Dec 2026,** asked whether the weather may come from a town the reader types, without ever asking for the location: "Lets keep the asking the user to minimal."
- **Deniz, 31 Dec 2026,** after trying a clickable version: "Weather should by default use the location, unless the user decides to change it". And: "Sudoku is just one thing, can we offer other games and interesting things that are traditionally on papers like crossword etc. for the reader to choose from ?"
- **Deniz, 1 Jan 2027, yes:** iOS asks for the location when the reader switches the weather on, and not over the first paper.
- Ours, for Deniz to change: an approximate location is enough for the weather, and a no to it leaves the line out; the words for the chance of rain; parked pages are printed once, with "Keep for the next paper"; all calendars are shown until the reader leaves one out, to ask as little as possible; a refused permission leaves a complete paper; the nine subjects, the three that are ticked, and "Slowpaper" as the paper's name.
- **Deniz, 31 Dec 2026,** leaving for the evening: "go ahead autonomously as much as you can". We started step 3 on it. Its words and its place on the Delivery time page are ours, for Deniz to change.

**Open, for Deniz, as far as the answers above don't settle them:** how many stories a paper should hold and whether the reader can go on to more, how we know that the news is relevant, local news, which controls the reader gets, whether the whole app should change to fit this paper, and which games and other old newspaper things it offers.
