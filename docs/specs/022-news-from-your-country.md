# 022 — News from your country

Status: Draft. Merging this spec is Deniz's OK to build it.
Milestone: after "Parked" and "Your day" (spec 021)
Design: to be drawn before the page is built

## Why

The paper misses the day's main news (J1). None of our sources is a daily news desk, so on 31 December 2026 The Morning Brief led with a government release, and the New Year ceasefire in Ukraine wasn't in it. Many of the sites that have this news allow their feeds for personal use only, so our server can't fetch them.

**Who has it, and how we know:** Deniz, who wants the daily news in the paper and proposed on 31 December 2026 that readers choose countries. That others miss it is a guess.

**What Deniz decided** (31 December 2026): the app may suggest well-known news sites per country without asking each publisher first. The reader's phone fetches them, the paper shows headline, short summary and link, and a publisher who asks is taken out ([ADR 0010](../adr/0010-suggested-news-sites.md)). Everything else here is a proposal.

## What to build

1. **"News from a country"** stands under "Add a section" on the editor's first page. It asks "Which countries do you want news from?" and offers the Netherlands, Turkey, the United Kingdom, the United States and Germany. More than one is fine. It never asks where someone is from and doesn't use the phone's location.
2. **Each country has about eight sites:** national and regional, with different viewpoints. Each row gives the name, the language and one neutral line, such as "Public broadcaster", "Regional, Groningen" or "Run by the state". Two or three are ticked at first, and the page says so. Below the list stands spec 017's line: the phone fetches these straight from the sites, and we haven't checked their terms. The reader changes the ticks and taps "Add". Nothing is added before that. A site that already feeds another Section says which one and stays there. Past 20 sites, the page says that the paper is full, as in spec 017.
3. **It becomes a Section** with the country's name, like any other: rename, move, remove, trust, words. "Add a site" (spec 017) stays below the list.
4. **The phone fetches the feeds,** as in spec 017, with the same limits and waiting times. Our server never does. Suggested sites count towards the 20 a reader can have.
5. **What the paper shows:** the site's own headline, its summary cut at 300 characters, its name and a link. Where a publisher agreed to an unchanged summary, it stays whole. Never the full text, also when the feed holds it. At most two stories a day from one publisher in a Section, also in empty places. This holds for every site on a list, also when the reader typed it in.
6. **No pictures from suggested sites,** unless the publisher allowed them (question 1).
7. **The main story is the one most of the reader's sites carry.** Today it is mostly the newest, whatever it is about. For these Sections, stories about the same event become one Story, within one language, and it names the other sites that have it. The Front Page leads with the event that most of the reader's sites carry, and between equals with the highest score of spec 003, so with trust and time. An event that only one site has gets no head start: then spec 003 decides as today. "Why is this here?" says so: "Three of your sites have this."
8. **The lists come with the story pool,** which every phone that prints its own Paper downloads whole. So we can correct a list or take a site out by the next morning, without a new app, and our server can't see which country a reader chose. A publisher who asks us to stop also goes on spec 017's list of sites the phone doesn't ask.
9. **Who isn't suggested:** a publisher who said no, whose terms rule out apps by name, or whom we asked and who hasn't answered.

**Look and feel:** pick a country, see the sites, add. Two taps for the ticked ones. No flags, no map.

**What changes elsewhere:** spec 020 said that we don't suggest sites that haven't agreed. This spec replaces that. The rest of spec 020 waits. Item 7 changes specs 003 and 015 (what leads the Front Page) and spec 017, item 6 (stories join only by address). Item 5 changes spec 017, item 4, for sites on a list. Their texts change with the code. The website's terms and privacy texts need new words, approved by Deniz, before readers get this.

## Acceptance criteria

- [ ] **Added.** Given a Paper, when the reader picks Turkey and taps "Add", then the next Edition has a Section "Turkey" from the ticked sites only.
- [ ] **Main news.** Given the feeds of one morning in each country, saved as test files, when at least one event is in two or more of the ticked sites, then the one in most sites leads the Front Page, ties go by spec 003's score, and it is printed once.
- [ ] **Joined well.** Given hand-labelled headlines in Dutch, Turkish, English and German, then no two different events become one Story, and at least 70% of the pairs about one event are found, as in spec 003.
- [ ] **Limits.** Given a feed with full stories and pictures, then the paper shows at most 300 characters (the whole summary where that was agreed), no picture unless allowed, and two stories per publisher in a Section.
- [ ] **Private.** Given any choice, then our server gets the same requests as without it, checked by a test.
- [ ] **Out.** Given a publisher who asked us to stop, then the next Edition doesn't print it, also for readers who had added it, the Section says so, and the phone doesn't ask that site again. It may ask once more on the morning the new list arrives.
- [ ] **Already there.** Given a ticked site that feeds another Section, or a Paper with 20 sites, then nothing breaks, nothing moves, and the page says why.
- [ ] **On time.** Given nine feeds of which three don't answer, then the paper is there within five seconds and names the three.
- [ ] **Old and new.** Given a pool without lists, or an app from before this spec, then everything works as today.
- [ ] **Fast.** Taps answer within 100 ms while the paper prints. `pnpm budget` passes, and no package is added.

**How we'll know it worked:** Deniz reads editions made from the real feeds, one per country, and finds the day's main news on the front page. The app counts nothing.

## States

Loading: the lists are usually on the phone with the pool. Error and offline without a saved pool: "The list of sites didn't arrive", with "Try again" and "Add a site". Empty: with no site ticked, "Add" waits for one. A site that doesn't answer: the end of the paper names it (spec 017). Largest text: the neutral line goes under the name. Dark: drawn with the page. VoiceOver: country, then each site as a tick box with its language and line.

## Out of scope

- More countries, cities, and finding a site by name.
- Translating stories, and the same event told in two languages as one Story.
- Asking for a country at first launch: spec 018 may link here.

## Tenet check

- Engagement used for selection? No: the reader's countries and ticks, and how many of their sites carry an event.
- Is the reader still the editor? Yes. We propose sites, the page says which we ticked, and nothing is added without a tap.
- Notification, badge or infinite surface? No.
- Delays the first story? No, it is in the editor. A Paper with these sites waits up to two seconds longer for feeds, as in spec 017.
- Respects the publisher? See ADR 0010. We credit, link, shorten and take out on request.
- Performance risk? Up to nine feeds for three countries. Not measured on a real iPhone yet.

## Open questions for Deniz

1. **Pictures from suggested sites?** **Proposed:** none, unless the publisher allowed them. Many belong to news agencies, and your yes was about headline, summary and link. The cost: country Sections are plainer, while the other Sections keep their pictures.
2. **The five lists,** with their ticks, come to you for one yes, all at once, before they reach the app.
3. **Who decides what a site's neutral line says,** above all "Run by the state"? **Proposed:** we use it only where an independent source says so, such as the State Media Monitor, and the page names that source. You see every line together with the lists.
4. **Before the App Store,** someone qualified looks at this together with spec 017's question about readers' own feeds. **Proposed:** the beta may start before that.

## Building order

1. `packages/core`: joining events in one language, the main story, the limits.
2. The lists in the story pool, after the yes to question 2.
3. The page, after its drawings.
4. The website's words.
