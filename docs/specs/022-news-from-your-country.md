# 022 — News from your country

Status: Building. Step 1 is in `packages/core`; nothing in the app uses it yet.
Milestone: after "Parked" and "Your day" (spec 021)
Design: to be drawn before the page is built

## Why

The paper misses the day's main news (J1). None of our sources is a daily news desk, so on 31 December 2026 The Morning Brief led with a government release, and the New Year ceasefire in Ukraine wasn't in it. Many of the sites that have this news allow their feeds for personal use only, so our server can't fetch them.

**Who has it, and how we know:** Deniz, who wants the daily news in the paper and proposed on 31 December 2026 that readers choose countries. That others miss it is a guess.

**What Deniz decided** (31 December 2026): the app may suggest well-known news sites per country without asking each publisher first. The reader's phone fetches them, the paper shows headline, short summary and link, and a publisher who asks is taken out. Later that day Deniz chose to build this plan with pictures ([ADR 0010](../adr/0010-suggested-news-sites.md)). The open questions below still wait.

## What to build

1. **"News from a country"** stands under "Add a section" on the editor's first page. It asks "Which countries do you want news from?" and offers the Netherlands, Turkey, the United Kingdom, the United States and Germany. More than one is fine. It never asks where someone is from and doesn't use the phone's location.
2. **Each country has about eight sites:** national and regional, with different viewpoints. Each row gives the name, the language and one neutral line, such as "Public broadcaster", "Regional, Groningen" or "Run by the state". Two or three are ticked at first, and the page says so and why: broad national news, a feed that holds a whole night, a public broadcaster where there is one, and not all of the same viewpoint. A site run by the state is never ticked at first. Below the list stands one line: the phone fetches these straight from the sites, and most of these publishers haven't agreed to be in Slowpaper. The reader changes the ticks and taps "Add". Nothing is added before that. A site that already feeds another Section says which one and stays there. Past 20 sites, the page says that the paper is full, as in spec 017.
3. **It becomes a Section** with the country's name, like any other: rename, move, remove, trust, words. "Add a site" (spec 017) stays below the list.
4. **The phone fetches the feeds,** as in spec 017, with the same limits and waiting times. Our server never does. Suggested sites count towards the 20 a reader can have.
5. **What the paper shows:** the site's own headline, its summary up to the last whole sentence within 300 characters, its name and a link. When the first sentence is longer, it prints without a summary, as in spec 016, item 13. Where a publisher agreed to an unchanged summary, it stays whole. Never the full text, also when the feed holds it. At most two stories a day from one publisher in a Section, also in empty places. A site that the reader typed in keeps spec 017's rules, also when it is on a list and also in papers made before this version: there the reader chose, here we suggest. Limits that we agreed with a publisher hold either way (`CappedSites.ts`).
6. **With the picture that the feed gives for a story,** as for any other source. The phone loads it straight from the publisher, and we never look for one on the article page. A publisher whose terms or answer rule out pictures, or who asks us to stop showing them, prints without. We can switch pictures off for one site by the next morning, as in item 8.
7. **The main story is the one most of the reader's sites carry.** Today it is mostly the newest, whatever it is about. For these Sections, stories about the same event become one Story, within one language, and it names the other sites that have it. That includes our own sources when they are in the reader's Paper, so an event isn't printed twice. We count publishers, not feeds: BBC News and BBC Scotland are one. The Front Page leads with the event that most publishers in the reader's Paper carry, and between equals with the highest score of spec 003, so with trust and time. An event that only one publisher has gets no head start: then spec 003 decides as today. "Why is this here?" says so: "Three publishers in your paper have this."
8. **The lists come with the story pool,** which every phone that prints its own Paper downloads whole. So we can correct a list or take a site out by the next morning, without a new app, and our server can't see which country a reader chose. A publisher who asks us to stop also goes on spec 017's list of sites the phone doesn't ask.
9. **Who isn't suggested:** a publisher who said no, whose terms rule out apps by name or forbid quoting even with credit, or whom we asked and who hasn't answered.

**Look and feel:** pick a country, see the sites, add. Two taps for the ticked ones. No flags, no map.

**What changes elsewhere:** spec 020 said that we don't suggest sites that haven't agreed. This spec replaces that. The rest of spec 020 waits. Item 7 changes specs 003 and 015 and docs/02, §4 (what leads the Front Page) and spec 017, item 6 (stories join only by address). Item 5 differs from spec 017, items 3 and 4, for sites that the reader ticked. Item 5 also changes spec 015, item 6 (the limit in a Section counts publishers, for such sites). Their texts change with the code. The website's terms and privacy texts need new words, approved by Deniz, before readers get this.

## Acceptance criteria

- [ ] **Added.** Given a Paper, when the reader picks Turkey and taps "Add", then the next Edition has a Section "Turkey" from the ticked sites only.
- [ ] **The rule.** Given an event that two or more publishers carry, then the one with most publishers leads the Front Page, ties go by spec 003's score, two feeds of one publisher count once, and the event is printed once.
- [ ] **Main news.** Given the first ticks and the saved feeds of at least five moments per country, with the main events of each picked by hand beforehand, then one of those events leads in at least four of five.
- [ ] **Joined well.** Given hand-labelled headlines in Dutch, Turkish, English and German, then no two different events become one Story, and at least 70% of the pairs about one event are found, as in spec 003.
- [ ] **Limits.** Given a feed with full stories and pictures, then a ticked site shows whole sentences of at most 300 characters together (the whole summary where that was agreed), and two stories per publisher in a Section. A picture comes from the feed, and a site whose pictures are switched off shows none.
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

1. **Pictures from suggested sites?** Answered by Deniz, 31 December 2026: yes. Known then: many belong to news agencies, whose terms we can't see. Question 4 covers them too.
2. **The five lists,** with their ticks, come to you for one yes, all at once, before they reach the app.
3. **Who decides what a site's neutral line says,** above all "Run by the state"? **Proposed:** we use it only where an independent source says so, such as the State Media Monitor, and the page names that source. You see every line together with the lists.
4. **Before the App Store,** someone qualified looks at this together with spec 017's question about readers' own feeds. **Proposed:** the beta may start before that.

## Building order

1. `packages/core`: joining events in one language, the main story, the limits. Deniz sees what leads at the saved moments before steps 2 to 4 start.
2. The lists in the story pool, after the yes to question 2. Each site gets its publisher's name there: two addresses of one publisher, such as `bbc.com` and `bbc.co.uk`, still count as two.
3. The page, after its drawings, with the words in "Why is this here?". Measure there how long joining holds up a tap on a phone.
4. The website's words.

## Findings while building

**How stories are joined** (`packages/core/src/Events.ts`; numbers in `Constants.ts`, under `event`). The rule of spec 003 counts shared words and works on English. This one weighs each word by how few of the morning's stories hold it, counts headline words double, and compares only a word's first seven letters, because Turkish, Dutch and German change its ending. So it needs no word lists. A language written without spaces would need another way.

- One publisher's stories join only around an event that another publisher has too. By themselves they may share a template, such as twelve horoscopes.
- A story joins a group only when it is like most of it, so a round-up of the news doesn't tie two events together.
- Two headlines that name different places or people never join, however alike they are: "Fire in Tilburg", "Fire in Rotterdam" (`Names.ts`). What a name is shows in the day's own stories: a word that nearly always has a capital. German gives every noun one, so there the word before it tells: "in Kassel", and "bei Kassel" when nothing follows "in"; a word that has an article in another story, "in einem Wohnhaus", is a thing and no name. Of ten invented pairs of different events, nine joined before and none does now. Of nine new ones, made afterwards, one still joins. The real headlines of 31 December keep the 201 pairs that were found, and five groups instead of six hold a story about another event. It also parts some stories about one event, when one site names the region and another the city, such as "Bayern" and "München", or in German when they name another kind of building in the same city and no story of the day has that word with an article: then the paper tells the event twice, which is better than hiding another one. It can't help in a script without capitals, or when a headline has a capital on every word and no other story uses the name.
- An event with news since the last Edition is told by its new stories only, so the paper doesn't show yesterday's.
- What the last Editions printed takes part in the joining, so an event isn't told again from another publisher until there is something new about it.
- Only an event that a publisher wrote about in the last 24 hours can lead. Right after a reader adds sites, everything is new to the phone, also a story of three days ago.
- **The last three are our choices, not decided by Deniz yet.** They narrow item 7: an event that many had yesterday and one has today gets no head start. Deniz judges them by what leads at the saved moments, before steps 2 to 4.
- The reader's rules decide first: what they left out never joins or counts.
- A summary that the feed cut short ends at its last whole sentence.
- It runs only in a Paper with a site that the reader ticked. Every other Paper prints as before.
- With 373 stories from nine feeds it takes about 50 ms on a cloud machine without a compiler. Not measured on a phone.
