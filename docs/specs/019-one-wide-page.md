# 019 — One wide page

Status: Approved (denwz/masthead#126, merged by Deniz 26 Dec 2026). The shelf's repair and the wide page are built. Spec 026 replaces its number of columns and its drawings.
Milestone: before the App Store launch, after the columns of spec 016
Design: drawings of 25 and 26 Dec 2026, with 40 stories and with 18. They show publishers' pictures, so they stay out of this public repository.

## Why

On an iPad, Slowpaper is a phone page on a big sheet (J2). With the look of spec 016, the paper is still a strip 588 points wide, 49% of an 11-inch iPad on its side, and the first screen shows one headline. A phone shows the next story. A tablet can show the page: what matters most, what else there is, and where it ends.

**Who has it, and how we know:** Deniz asked on 25 Dec 2026 that it work on a tablet as well as on the phone. How many readers use a tablet, and whether they want this page, is **a guess**. Cheapest check: ask the first beta readers what they read on.

**Why before the App Store:** the app already runs on iPad. Other developers report that Apple doesn't let an app drop iPad support once it is published. We found that on forums, not in Apple's documentation.

**It isn't only about iPads.** Apple's folding iPhone is nearly as wide inside as an iPad mini, and an iPad window can have any size. So every rule below asks how wide the paper is, never what the device is.

**Widening the paper isn't enough.** We tried it on 26 Dec with the code of spec 016. The main picture grew with the page, filled the first screen on its side and pushed every headline off it. The items below come from that.

## What to build

1. **The paper uses the window,** up to 1,440 points. In a window of 600 points or more, its margins are 28 points and the room between columns is 22. From 1,000 points the margins are 32. Narrower windows keep the phone's page.
2. **Three to five columns,** by the rule of spec 016, item 6. At the default text size that is three on an iPad mini, an unfolded iPhone and an 11-inch iPad upright, four on a 13-inch upright, and five on every iPad on its side. Half an 11-inch iPad's screen gets two, half a 13-inch one three. An iPhone on its side is wide enough too, so it gets this page.
3. **The main story spans two columns,** on the Front Page and in each Section, from three columns up. The next best stories stand beside it, the others under it. All columns end within three lines of summary of each other, as in spec 016.
4. **Pictures stay in proportion.** The main story's picture is never wider than two columns, and any other picture never wider than one. A story that goes across more columns than that puts its words beside its picture.
5. **Days with few stories.** When there are too few stories to fill the columns beside the main one, its words stand beside its picture. No line of text is ever wider than the longest reading line (`articleMeasure`).
6. **The top of the page.** The nameplate grows with the paper, with the sun on its left and the moon on its right. The opening line moves up into the row of the date and the page number, so the first story starts higher. It goes on a line of its own when the row has no room for it.
7. **The foot of the Front Page.** "In this edition" and "The day in small" stand side by side. The Sections stand next to each other with their drawings.
8. **Turning and resizing.** The story at the top of the screen stays at the top when the reader turns the iPad or changes the window.

A story opens as it does today: the full window, with the text in one column of reading width.

**First, a small repair for the beta,** in a pull request of its own. On its side, the shelf shows a photo and no headline, because each front page is as wide as the screen allows. It will be sized so that a whole front page fits the height, with more than one in view where there is room, and it keeps its place when turned. The seven lines that say "phone" to the reader will say "device".

## Acceptance criteria

- [ ] **Headlines in view.** Given an 11-inch iPad on its side and a Front Page of five stories, when the paper opens, then all five headlines are whole on the first screen.
- [ ] **Columns.** Given the windows of item 2, then `layoutEdition` gives those numbers of columns, and one or two at the largest text.
- [ ] **By rank.** Given a page of three columns or more, then the second story stands at the top of the first column beside the main one. VoiceOver reads the main story, the columns beside it, then the columns under it, each from its top.
- [ ] **In proportion.** Given Sections of 1 to 12 stories, with and without pictures, at every width from 320 to 1,440 points, then every story is printed once, no picture breaks item 4, no line breaks item 5, and no headline is cut.
- [ ] **No holes.** Given the same Sections, then columns that hold stories end within three lines of summary of each other, by estimate. Where the stories make that impossible, the test names the case and its hole.
- [ ] **Keeps its place.** Given a reader halfway through the paper, when they turn the iPad or resize the window, then the story they were at is still in view.
- [ ] **The phone's page is the same.** Given a window under 600 points, then the rows are the ones spec 016 gives.
- [ ] **As fast.** Scrolling drops no frames and a story opens no slower than on the phone, on the iPad simulator first and then on a real iPad. `pnpm budget` passes, and no package is added.

**How we'll know it worked:** Deniz reads the paper on an iPad for a week and doesn't go back to the phone at home. The app counts nothing.

## States

Loading, error, offline and "no stories at all" keep their words, centred in a column of reading width under the wide nameplate. Dark is the night palette. At the largest text the page has one or two columns. VoiceOver order is in the criteria.

## Checks this needs

- **Simulator:** an iPhone on its side; on an iPad, turning and resizing with the paper scrolled; the editor, the delivery time and "Why is this here?" as sheets; the zoom into a story and back; the window's buttons over the nameplate; a keyboard; dark and largest text.
- **A real iPad, before the App Store:** scrolling, story opening, text size at reading distance, VoiceOver column by column, and two apps side by side.
- **App Store:** at least one 13-inch iPad screenshot from the real app, with pictures we may show there (launch plan, item 7).

## What it changes elsewhere

- The product spec had the iPad page in the paid tier and in M4, and the launch plan had it after launch. Both change with this pull request (decision 1).
- docs/04-design-direction.md is updated with the code: three to five columns, not three to six.
- `tabletBreakpoint` goes. Nothing uses it, and the page doesn't ask for the device.
- The web build gets the same page, because it is the same code.

## Out of scope

The story opening beside the paper: planned as the first update after launch, with its own spec. Pages you turn: only if Deniz prefers them after reading the wide page for a while. Keyboard shortcuts, Android tablets, a wide editor, and a different choice of stories for a wide page: the Edition is the same on every device.

## Tenet check

- Engagement used for selection? No. Rank places the stories, and the Edition doesn't change.
- Notification, badge or infinite surface? No. In the drawings, 40 stories take about five iPad screens. The phone needs about nine and a half.
- Delays the first story? No. It starts higher on the page, and nothing new is fetched.
- Performance risk? Yes. The first screen of an 11-inch iPad draws about nine headlines and five pictures, where the phone draws two of each. A block still holds at most three stories per column, and we measure before and after.

## Decisions

1. 26 Dec 2026, Deniz: the tablet plan. The shelf is repaired for the beta, one wide page of three to five columns comes for every reader before the App Store, and stories open beside the paper after launch.
2. 26 Dec 2026, Claude: the details of items 1 and 3 to 8. They come from the drawings and from trying the page with spec 016's code in Chrome. No iPad or simulator was used.

3. 26 Dec 2026, Deniz: the real iPad is Deniz's own. Deniz and Claude do the testing themselves, without a group of five readers.
4. 26 Dec 2026, Claude: that test uses a TestFlight build that has the page. The details of the shelf's repair are in [spec 007](007-starter-papers.md), decision 16.
5. 26 Dec 2026, Claude: details found while building the page. With large text the paper is narrower, so that no column is wider than a reading line (item 5). To end with the columns beside it, the main picture may be 15% lower or 30% taller than 3:2, and one story may go across the two columns under the main story instead of columns there. An iPhone on its side loses the room beside its camera, so it can get a column fewer than an iPad mini. Where that closes a hole, stories change places with one near them in rank; the main story and the second one never move. In "In this edition" every Section gets the room of the longest word in their names, and two lines hold about as many Sections each. Columns are a whole number of points wide, so the paper can be up to four points narrower than its room: on iOS a headline that just fits could keep an empty line under it otherwise (28 Dec 2026, found on the iPad simulator).
6. 28 Dec 2026, Claude: with spec 016's item 13 a summary grows by whole sentences instead of lines, so columns can't be evened out as finely. The page now counts with those sentences when it chooses its rows, and gives a story the width of the page sooner. On seven Editions made of published stories the average hole is 44 points, and it was 38 with loose lines; the holes over three lines went from 80 to 96, and those over six lines from 33 to 17. The test of "no holes" names 42 of its 144 cases, and 20 before.
7. 26 Dec 2026, Claude: "the story at the top of the screen" (item 8) is the one that starts nearest the top edge. After a turn it stays that story until the reader scrolls on, so turning back returns to the same place. An iPhone knows the room beside its camera only a moment after the turn, which lays the page out once more, so the page then goes back to that story again (28 Dec 2026). At the top of the paper nothing moves.

## Open questions

None.
