# 011 — The morning notification

Status: Building
Milestone: Launch (docs/06-launch-plan.md, decision 4)
Design: picked on 22 Dec 2026 (decision 5): direction B, Off and On in words, in docs/design/011-morning-notification/. The switch off, on, refused and when it could not be set, and the notification, in light and dark, at the default and largest text. The three directions of the round are there too (`round-*.png`). They were drawn with the web build in Chrome at iPhone size, not on the simulator: iOS draws the sheet's edge and the whole notification itself, the app icon is not designed yet, and lines may break elsewhere at the largest text.

## Why

A printed paper lands on the doormat, and the reader knows it is there. Slowpaper arrives at the reader's delivery time (spec 010) without a sound, so a reader who wants to start the day with it (J2) has to remember to look. This spec lets that reader ask for one quiet line a day saying the paper has arrived. It is off until they ask, it is the only notification Slowpaper sends, and the phone schedules it by itself, so no server learns that they asked or when they read.

## User stories

- As a morning reader, I want a quiet word when my paper arrives, so that I can sit down with it without checking the app.
- As a reader who never asked, I want to hear nothing, so that Slowpaper stays the calm thing on my phone.
- As a reader who changed their mind, I want to turn it off where I turned it on, so that I never have to hunt for it.
- As a reader who stopped reading for a while, I want it to go quiet by itself, so that it never becomes a nag.

## What to build

1. **The switch.** The Delivery time sheet (spec 010), opened with "Change the time" at the end of the Edition, gains one switch under the time: "Tell me when it arrives", set as the words Off and On (decision 5) with a line under it saying how quiet it is (decision 6). It is off by default. Nothing else in the app mentions the notification: no prompt, card or reminder.
2. **Asking iOS.** Turning the switch on is the only thing that brings up iOS's permission question, and only the first time. The app asks for banners alone: no sounds and no badges.
3. **Refused.** If the reader refuses, or turns notifications off later in the Settings app, the switch shows off, with a line saying that notifications are off for Slowpaper in Settings and a link that opens them there. When the reader comes back having allowed them, the switch turns on if they had asked for it.
4. **The notification.** One line, "Your paper is ready.", under the app's name. It never carries a headline, a story, a count, a picture or the Paper's name, which may be private on a lock screen. It makes no sound and sets no badge.
5. **When.** At the reader's delivery time, on the phone's clock, once for each Edition. The days come from the same rule as "Next edition" (`packages/core`, `deliveryAfter`), so the first one is the next Edition the reader has not received. A plain daily repeat would be wrong: a reader who has today's paper and moves the time from 06:30 to 18:00 would be told at 18:00 today about a paper that comes tomorrow.
6. **A week ahead.** The phone holds the notifications of the next seven days, one for each day the reader's paper comes on (spec 021, step 3). They are set again whenever the app opens, the delivery time changes, the switch changes, or the background download runs because of a new Edition. Only a reader opening the app extends the week, so after seven days unopened the notification stops. Opening the app starts it again.
7. **Tapping it** opens the app on today's Edition. If the reader left the app on another screen, such as the shelf or a story, it returns to the Edition.
8. **Clearing.** Opening the app, from the notification or not, removes Slowpaper's notifications from Notification Center. A background download that brings a new Edition removes all but the newest (decision 14). If the app is open at the delivery time, no banner appears.
9. **On the phone only.** Local notifications through `expo-notifications`, with its remote notifications turned off, so the app has no push entitlement, no push token and no new server. A small module of our own sets them (decision 15). The choice is kept on the phone, next to the delivery time.

## Acceptance criteria

- [ ] **Off by default.** Given a new install, when the reader reads an Edition to its end and closes the app, then iOS has not asked for permission and nothing is scheduled.
- [ ] **Turn on.** Given the Delivery time sheet and a phone that has not been asked, when the reader turns the switch on and allows notifications, then the switch is on, seven notifications are scheduled, and both survive restarting the app.
- [ ] **What is asked.** Given the permission request, then it asks for alerts, and not for sounds or badges.
- [ ] **Refused.** Given the reader refuses, then the switch is off, the line about Settings and its link show, and nothing is scheduled. Given they then allow notifications in Settings and return, then the switch is on and seven are scheduled.
- [ ] **Turned off in Settings.** Given the switch is on, when notifications are turned off in the Settings app, then the sheet shows the switch off with the same line.
- [x] **Turn off.** Given the switch is on, when the reader turns it off, then nothing is scheduled.
- [x] **First day.** Given today's Edition on the phone, a delivery time of 06:30 and a clock at 08:00, when the reader turns the switch on, then the first notification is for 06:30 tomorrow. Given yesterday's Edition and a clock at 05:00, then it is for 06:30 today.
- [x] **New time.** Given today's Edition on the phone and seven notifications for 06:30, when the reader sets 18:00 at 10:00, then the old seven are gone and the first new one is for 18:00 tomorrow, not today.
- [x] **One a day.** Given any order of opening the app, changing the time and turning the switch off and on, then no two scheduled notifications fall on the same date, and none falls before the next Edition the reader has not received.
- [ ] **Travel.** Given notifications scheduled in Europe/London for 06:30, when the phone moves to America/Los_Angeles and the app is not opened, then the next one comes at 06:30 in Los Angeles. Given a delivery time the clocks skip, then it comes at the time spec 010 gives that day (decision 20).
- [ ] **Goes quiet.** Given the switch is on and the app is not opened, when seven notifications have come, then no eighth comes, even if background downloads ran meanwhile. When the reader opens the app, seven are scheduled again.
- [ ] **What it says.** Given a notification arrives, then it reads "Your paper is ready." under "Slowpaper", without sound, and the app icon has no badge.
- [ ] **Tap.** Given a notification on the lock screen, when the reader taps it, then today's Edition opens, from a cold start and from the shelf or a story, and Notification Center holds none of Slowpaper's.
- [ ] **App open.** Given the app is open at the delivery time, then no banner appears.
- [ ] **No push.** Given a release build, then it has no `aps-environment` entitlement, and turning the switch on makes no network request.
- [ ] **Fast.** The iOS bundle stays under 2.6 MiB (`pnpm budget`), and the first story on a cold start comes no later than before, measured as in spec 010.
- [ ] **Accessibility.** Given VoiceOver, then the switch is one element that reads its label and its state, and the line about Settings follows it. The largest text keeps the switch and its label whole.

## States

- **Loading:** none. The switch shows the stored choice at once; if iOS then says notifications are off, it changes to the refused state.
- **Empty:** does not apply. A quiet day still has an Edition, so its notification comes.
- **Error:** if iOS cannot schedule, the switch goes back to off with "The notification could not be set." and the fault is logged. If the stored choice cannot be read, the switch is off.
- **Offline:** everything works offline. If the phone is offline at the delivery time, the notification still comes, and the app opens on the saved Edition with its existing notice (spec 005).
- **Late paper:** on a day the Edition is late, the notification still comes, and the app shows yesterday's Edition with the late line, as today. No second notification follows. Editions are due 30 minutes before the delivery time, 99% of the time (spec 010, item 9).
- **Largest Dynamic Type:** Off and On move under the label. The switch is below the fold of the sheet when it opens, and the reader scrolls to it.
- **Dark:** as drawn in the design round.
- **VoiceOver order:** after the common times and the line at the foot of the time, before the end of the sheet.

## Out of scope

- A settings page: spec 012 may show the same switch there.
- Any other notification: breaking news, reminders to read, Developing Stories, a late paper, or news about the app.
- The day's lead story in the notification. It would make a news alert of it, and the phone cannot promise it has the Edition yet.
- Push from our servers.
- The web, where the switch is not shown, and Android, which comes later (product spec §9).
- Counting how many readers turn it on or tap it.

## Tenet check

- **Does anything here use engagement for selection?** No. The notification knows the delivery time and which Edition is on the phone, and tells the edition builder nothing. The week in item 6 counts from when the app was last opened; that stays on the phone and only ever makes Slowpaper quieter.
- **Does it add a notification, badge, or infinite surface?** Yes, a notification, within tenet 3: opt-in, at most one a day, no badge, no sound, and it stops when it goes unanswered for a week.
- **Does it delay the first story?** No. Nothing asks for permission before or during reading, and scheduling happens after the Edition is on screen.
- **Performance risk?** The bundle: it is 2.91 of 3 MiB before `expo-notifications`. If the package does not fit, the alternative is a small native module of our own, as `slowpaper-metrics` is. The Fast criterion decides.
- **Private by design (tenet 9).** The choice, the time and the schedule stay on the phone.
- **Respect the publisher (tenet 8).** Unchanged: the notification quotes no story.

## Open questions

None left: see the decisions.

## Decisions (22 Dec 2026)

1. **The switch lives in the Delivery time sheet** (item 1), not as a link of its own. The time and the word that the paper has come belong together, and the end of the Edition keeps its three links.
2. **It stops after seven days unopened** (item 6), and starts again when the reader opens the app.
3. **It says "Your paper is ready."** (item 4), the vision's own words, on every day and for every Paper.
4. **It is silent** (item 4): it lights the screen and makes no sound, so the app never asks iOS for sounds.

## Decisions from the design round (22 Dec 2026)

5. **Direction B, Off and On in words.** "Tell me when it arrives" with Off and On at the end of the row, the chosen one in ink and underlined, as the editor's word choices are (spec 009, decision 7). The whole row takes the tap, because the words are small. VoiceOver still reads one switch with its label and state (Accessibility criterion).
6. **A line under the switch says how quiet it is**: "One quiet line a day. No sound, no badge." When notifications are refused, it gives way to "Notifications are off for Slowpaper in Settings." and the link "Open Settings"; when the notification could not be set, to that line (States, Error).

## Decisions made while building (22 Dec 2026)

7. **The package is imported file by file** from `expo-notifications/build`. Importing it whole takes the bundle to 3.01 MiB, because its push code comes along; the files this spec needs bring no push code. Lint rejects the whole package, and its foreground handler, which shows notifications over the open app with a sound until told otherwise. Without a handler iOS shows none while the app is open (item 8).
8. **A day that has had its notification never gets a second one** (tenet 3). On a late day the 06:30 notification comes and the phone still has yesterday's Edition. If the reader then sets 18:00, the next notification is tomorrow's, although the paper itself comes at 18:00. The phone keeps the date of the last notification with the choice. A notification has come when it is no longer waiting on the phone, so a trip west does not bring a second one for the same date.
9. **A download never adds a day** (item 6). It sets again only the days up to the last one set when the reader last had the app open.
10. **If a background download cannot set them**, the fault is logged and the choice stays on, because the next open sets the week again. In the app the switch goes back to off, as under States.
11. **Tapping the notification opens today's Edition even if the app stayed in memory overnight**, and closes the publisher's page if the reader left one open. A new day's Edition starts at its masthead, not where the reader left the last one.
12. **A phone restored from a backup** keeps the choice but iOS has not been asked there. The switch shows off until the reader turns it on, because nothing else may bring up iOS's question (item 2).
13. **A delivery time the clocks repeat**, in the hour when summer time ends, can bring that day's notification an hour before the Edition: iOS takes the first of the two and spec 010 the second. It happens once a year, and only for delivery times in that hour of the night.
14. **Older ones make way for the newest** (owner's choice, 22 December 2026). When a background download brings a new Edition, the app removes all but the newest of its notifications from Notification Center, so a reader who stays away usually finds one line. iOS decides when downloads run, so on some days a few remain; opening the app still clears them all (item 8).

## Decision after the simulator check (23 Dec 2026)

15. **Our own module sets the notification**, `apps/reader/modules/slowpaper-notifications`, and `expo-notifications` does the rest. The package gives each date a calendar that keeps the timezone it was set in, so after a trip the notification came at the old zone's time until the app was opened. Ours gives no calendar. iOS then reads the date in the phone's own calendar, so the module writes it in that one: on a phone set to the Buddhist calendar, a bare 2026 would never come.

## Measured

- **Bundle (Fast), 23 December 2026.** 2.96 MiB of 3 with everything in, from 2.91 before.
- **Cold start (Fast), 23 December 2026**, before decision 15, on the simulator: median 3.3 s with the notification and 3.4 s without it, five launches each. The computer was busy (2.8 to 6.1 s), so neither compares with spec 010's 2.9 s.
