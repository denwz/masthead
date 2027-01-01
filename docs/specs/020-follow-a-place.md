# 020 — Follow a place

Status: Draft. Deniz answered "Yes to all" on 26 Dec 2026 to a summary that recommended this page; the details below are new. Merging this spec is the OK to build it, once the check under "Why" has passed.
Changed by spec 022 (31 December 2026): the app may suggest news sites per country, also ones that haven't agreed. Item 4's last sentence and, under "Out of scope", the ban on suggesting such sites no longer hold. Ready papers per country stay out. The rest of this page waits.
Milestone: after the first public beta has started, and after specs 017 (add your own sources) and 018 (make your own paper)
Design: docs/design/020-follow-a-place/ (three pages, light and dark, drawn with the app's own components in a browser)

## Why

A reader wants news about the places that matter to them, in the languages they read (J3, tenet 1). With spec 017 they can already make a Section, call it "Estonia" and add a site. But nothing in the app says so, and nothing says which places we have sources for ourselves.

**Who has it, and how we know:** Deniz, 25 Dec 2026, who reads news of the world, the Netherlands and Turkey, and asked how the paper can fit any reader, "whoever the user is". That others miss it is **a guess**.

**Check before we build:** ask five beta readers which places they read about last week, and where. Go on if at least three name a place their paper doesn't cover, and at least two of those didn't find out by themselves that they can add a site. Otherwise one sentence under "Add a section" is enough, and this spec is dropped.

**What we found:** on 25 Dec 2026 we looked for news sites in Spain, Estonia, Ukraine, Morocco, Brazil and India. Each country had a working feed that a reader can add. Only Ukraine and Brazil had a source whose terms seem to let us print it ourselves, and Ukraine's is its government. So we can accept any place, but fill only a few.

## What to build

1. **"Follow a place"** stands under "Add a section" on the editor's first page. It opens a page with one field, "A place or a language", and below it the places we have sources for, each with how many and in which languages. That list is short and has an end.
2. **The reader names it.** A country, a region, a city or a language: "Catalonia", "Utrecht", "Turkish". They can follow as many as they like, one at a time. The page asks what they want to read about, never where they come from. No word on screen and no name in the code or the saved Paper says origin, background or home country.
3. **When we have something,** the page lists those sources with their language, and "Add" at each. A source that already feeds another Section says which one, and offers "Move here", because a source feeds one Section. A government or parliament says "An official voice, not a newspaper." Below them stands "Add a site", for any site the reader knows (spec 017).
4. **When we have nothing, it says so and helps:** "We have no source for Estonia yet. Do you know a good news site there? Add it, and your phone will fetch it." Then "Add a site" and "Not now". We don't suggest sites that haven't agreed.
5. **The Section comes with its first source,** with the name the reader typed. Until then nothing is saved, so "Not now" leaves no empty Section. If the paper already has a Section by that name, sources go there. Afterwards it is a Section like any other: rename, move, remove, words, number of stories.
6. **What we know about each of our sources:** the places it mostly writes about, its language, and whether it is an official voice. This stands in `packages/core` beside the sources' names, and the story pool carries it, so a new source shows up without a new app. Older apps ignore it. No database change.
7. **Finding a place.** What the reader types is compared, without regard to capitals and accents, with the names of the places we have, in English and in their own languages ("Türkiye", "Turkey"), and with spec 017's list of languages. Under a country, sources for its regions and cities show too. Anything else is taken as typed: we keep no list of the world's places.
8. **Our sources in other languages** are read aloud in their own language and print in their own direction, as spec 017 does for a reader's own.

**Look and feel:** name it, see honestly what there is, add. Two taps after typing when we have a source. No map, no flags.

**Who sees what.** The places a reader follows can hint at their background or views, so they stay on the phone like the rest of the Paper. The phone sends nothing while the reader types or looks. Everyone who prints their own Paper downloads the same story pool. We don't split it by place, because then our server could see which places a phone asks for.

**It adds no sources.** Today the list would show the United Kingdom, the European Union and the United States, all in English. Each new source is its own pull request with Deniz's yes, as always, and names its place, its language and whether it is official. A place is only listed while it has a source that works.

## Acceptance criteria

- [ ] **Something.** Given a source of ours for a place, when the reader types that place in English or its own language, then its sources show, and after "Add" the next Edition prints them in a Section with that name.
- [ ] **Nothing.** Given "Estonia" without a source of ours, then the page says so. "Add a site" leads to spec 017's page, and the site lands in a new Section "Estonia". "Not now" leaves the Paper unchanged.
- [ ] **Several.** Given a country, a city and a language followed one after another, then the paper has three Sections, each with its own sources.
- [ ] **Moved.** Given a source that feeds News, when the reader taps "Move here", then it feeds only the new Section and keeps its trust.
- [ ] **Private.** Given any typed place, then no request leaves the phone that wouldn't without it, checked by a test.
- [ ] **Official.** Given a source from a government or parliament, then its row says so. A test fails when a source of ours lacks its language, or an answer to "is it official?".
- [ ] **Old and new.** Given a pool without places, then the page still works as if we had none. Given an app from before this spec, then it reads the new pool as before.
- [ ] **Fast.** Each letter typed and each tap answers within 100 ms. `pnpm budget` passes, and no package is added.

**How we'll know it worked:** four of five beta readers follow a place within a minute, without help, and a week later at least three of them still have that Section. We ask them; the app counts nothing.

## States

Loading: the field is there at once; the list of places comes with the pool, which is usually on the phone. Empty: item 4. Error and offline without a saved pool: "The list of places didn't arrive", with "Try again"; "Add a site" says it needs a connection (spec 017). Largest text: a row's action goes under its text, as elsewhere in the editor. Dark: drawn. VoiceOver: the field, then the places, each with its number of sources; what was found is announced. On a tablet the page follows the editor's width.

## Out of scope

- Ready papers per country, and suggestions of sites that haven't agreed: that would make us the editor, and most publishers haven't said yes.
- Finding a site by its name.
- Using the phone's language, region or location. With a list this short a suggestion saves nothing.
- "Make your own paper" (spec 018) may open this page with one line of its own; that is decided there.
- Media controlled by a state but presented as a newspaper: none is on our list. Before one is, we decide how to label it and whose judgement we name.
- Lists kept by volunteers, word rules that know endings, translating the app or a story, and the same event told in two languages as one Story.

## Tenet check

- Engagement used for selection? No, only what the reader names and adds.
- Notification, badge or infinite surface? No.
- Delays the first story? No. It is in the editor, not in the first launch.
- Respects the publisher? Only sources whose terms allow it are listed. A site the reader adds follows spec 017, with its open question for the App Store.
- Performance risk? The pool grows with every source, for everyone who prints their own Paper. On the morning of 26 Dec 2026 it was 45 KB, 59 stories, a quiet day. Each new source's pull request gives the new size.

## Open questions for Deniz

1. **Build only after the check with five beta readers?** **Proposed:** yes. Until then spec 017 already lets anyone add a site for any place.
2. **One field for a place or a language, instead of asking both?** **Proposed:** yes. We have so few sources per place that a second question would have nothing to choose from. Each source shows its language.

## Building order

Two pull requests: what we know about our sources, in the pool (items 6 and 8), then the page.
