# 022 — News from your country

Status: Building. Steps 1 and 3 are in the code; the lists (step 2) are in a pull request of their own. Of item 10, "From outside" and the mark for a site run by the state come with the lists that need them. Deniz said yes on 31 December 2026 to every country instead of five, and to subjects, as described here.
Milestone: after "Parked" and "Your day" (spec 021)
Design: to be drawn before the page is built

## Why

The paper misses the day's main news (J1). None of our sources is a daily news desk, so on 31 December 2026 The Morning Brief led with a government release, and the New Year ceasefire in Ukraine wasn't in it. Many of the sites that have this news allow their feeds for personal use only, so our server can't fetch them.

**Who has it, and how we know:** Deniz, who wants the daily news in the paper and proposed on 31 December 2026 that readers choose countries. That others miss it is a guess.

**What Deniz decided** (31 December 2026): the app may suggest well-known news sites per country without asking each publisher first. The reader's phone fetches them, the paper shows headline, short summary and link, and a publisher who asks is taken out. Later that day Deniz chose to build this plan with pictures ([ADR 0010](../adr/0010-suggested-news-sites.md)), and asked for all countries: the five of the first version were only examples. Deniz also found the subjects too few, and said yes to filling both this way. The open questions below still wait.

## What to build

1. **"News from a country"** stands under "Add a section" on the editor's first page. It offers every country, by name, with a field to find one. A reader picks one at a time and can come back for more. The country of the phone's region setting stands first, because that needs no question and no permission. It never asks where someone is from and doesn't use the phone's location.
2. **A country has up to eight sites:** national and regional, with different viewpoints. Each row gives the name, the language and one neutral line, such as "Public broadcaster", "Regional, Groningen" or "Run by the state". Two or three are ticked at first, and the page says so and why: broad national news, a feed that holds a whole night, a public broadcaster where there is one, and not all of the same viewpoint. A site run by the state is never ticked at first. Below the list stands one line: the phone fetches these straight from the sites, and most of these publishers haven't agreed to be in Slowpaper. The reader changes the ticks and taps "Add". Nothing is added before that. A site that already feeds another Section says which one and stays there. Past 20 sites, the page says that the paper is full, as in spec 017.
3. **It becomes a Section** with the country's name, like any other: rename, move, remove, trust, words. "Add a site" (spec 017) stays below the list.
4. **The phone fetches the feeds,** as in spec 017, with the same limits and waiting times. Our server never does. Suggested sites count towards the 20 a reader can have.
5. **What the paper shows:** the site's own headline, its summary up to the last whole sentence within 300 characters, its name and a link. When the first sentence is longer, it prints without a summary, as in spec 016, item 13. The summaries of the publishers in `CappedSites.ts` stay whole, whatever their length. Never the full text, also when the feed holds it; behind a tap, spec 024 can show it. At most two stories a day from one publisher in a Section, also in empty places. A site that the reader typed in keeps spec 017's rules, also when it is on a list and also in papers made before this version: there the reader chose, here we suggest. The limits in `CappedSites.ts` hold either way: The Conversation, bianet and Evrensel have at most two stories in a Section, all their feeds together, and never fill an empty place. For bianet and Evrensel, Deniz decided on 2 January 2027 on both: two stories, also when the reader typed the address, and the summary as the site gives it, also past 300 characters.
6. **With the picture that the feed gives for a story,** as for any other source. The phone loads it straight from the publisher, and we never look for one on the article page. A publisher whose terms or answer rule out pictures, or who asks us to stop showing them, prints without. We can switch pictures off for one site by the next morning, as in item 8.
7. **The main story is the one most of the reader's sites carry.** Today it is mostly the newest, whatever it is about. For these Sections, stories about the same event become one Story, within one language, and it names the other sites that have it. That includes our own sources when they are in the reader's Paper, so an event isn't printed twice. We count publishers, not feeds: BBC News and BBC Scotland are one. The Front Page leads with the event that most publishers in the reader's Paper carry, and between equals with the highest score of spec 003, so with trust and time. An event that goes on prints only what is new, but every publisher that had it in the last 24 hours counts, and the lead shows the newest report (Deniz, 1 January 2027). An event that only one publisher has gets no head start: then spec 003 decides as today. "Why is this here?" says so: "Three publishers in your paper have this."
8. **The lists are one file beside the story pool.** The pool names its version, and a phone that prints its own Paper fetches the whole file again only when that changed. For 1,000 sites it is about 23 KB, too much to send everyone every morning. So we can correct a list or take a site out by the next morning, without a new app, and our server can't see which country a reader chose. A publisher who asks us to stop also goes on spec 017's list of sites the phone doesn't ask.
9. **Who isn't suggested:** a publisher who said no, whose terms rule out apps by name or forbid quoting even with credit, or whom we asked and who hasn't answered. Neither is an outlet that the European Union has banned (Regulation 833/2014, Annex XV), or a site whose terms we couldn't read.
10. **What a reader sees where we have little.** No country is missing from the list, and none is a dead end.
    - **Five sites or more, from at least three publishers:** as in items 1 to 7.
    - **Fewer:** "We found three sites for Estonia", then those. With a single publisher there is no event that several have, so spec 003 decides what leads.
    - **Only sites run by the state:** they are shown and say so, and none is ticked.
    - **None:** "We have no site for Tuvalu yet. Do you know one?", then "Add a site" (spec 017).
    - In the last three, sites of international broadcasters that report on that country or region, in its language where they do, stand below under "From outside". They count as sites of their own, and none is ticked.
11. **How a list is made, without trying every site by hand.**
    - **Candidates** come from open lists: [news outlets per country, from Wikidata](https://github.com/datasets/news-outlets) (CC0, renewed monthly) and [awesome-rss-feeds](https://github.com/plenaryapp/awesome-rss-feeds) (CC0). Best known first, by the number of Wikipedia editions that describe a paper. We add well-known broadcasters, which the first list mostly lacks.
    - **A script asks each site once,** with the app's own code for "Add a site". It keeps a site only when it has a feed over https that holds twelve hours of news or more, had five stories in the last day, is in the language we say, and gives headlines and links. It notes whether there are summaries and pictures, and how many of its stories other sites of that country have too: a site that shares none is probably not general news.
    - **It runs on a computer with an ordinary connection,** as a phone has. Many sites refuse data centres.
    - **An agent then reads each site's terms** for item 9, and looks up who runs it (question 3). This is the slow part, and no script replaces it.
    - **Once a month the script runs again.** A site that failed twice leaves the list.
12. **Subjects work the same way.** Under "Add a section", a subject such as sport, business or food offers sites whose feed is about that subject. First come sources whose licence lets our own server use them, each with its own yes from Deniz as always, then the subject feeds of sites on the lists above, then specialist sites. Nothing is ticked at first, except where the reader picked the subject for their first paper (spec 018). A subject that we can't fill yet says so and offers "Add a site". We start in English and in the languages of the first five countries, and each row names its language. The main story rule holds here too.
13. **"Small and independent"** is a second, short list under a country: quiet sites run by small newsrooms, such as one for a city or a region (Deniz, 1 January 2027). Nothing on it is ticked, and it asks for no number of stories a day, because such a site may have nothing new for days. Everything else holds: a feed over https, terms that were read, headline, short summary and link, and Deniz's yes to each site. A country without such a site doesn't show the heading. Ten sites stand on it now, for the Netherlands, the United Kingdom, the United States and Germany (Deniz said yes to the last eight on 2 January 2027). Three print without pictures (`sitesWithoutPictures`), and the stories of four always open on their own site (`noWholeStories`).

**Look and feel:** pick a country, see the sites, add. Two taps for the ticked ones. No flags, no map.

**What changes elsewhere:** spec 020 said that we don't suggest sites that haven't agreed. This spec replaces that. The rest of spec 020 waits. Item 7 changes specs 003 and 015 and docs/02, §4 (what leads the Front Page) and spec 017, item 6 (stories join only by address). Item 5 differs from spec 017, items 3 and 4, for sites that the reader ticked. Item 5 also changes spec 015, item 6 (the limit in a Section counts publishers, for such sites). Their texts change with the code. The website's terms and privacy texts need new words, approved by Deniz, before readers get this.

## Acceptance criteria

- [x] **Added.** Given a Paper, when the reader picks Turkey and taps "Add", then the next Edition has a Section "Turkey" from the ticked sites only.
- [ ] **The rule.** Given an event that two or more publishers carry, then the one with most publishers leads the Front Page, ties go by spec 003's score, two feeds of one publisher count once, and the event is printed once.
- [ ] **Main news.** Given the first five countries, the first ticks and the saved feeds of at least five moments per country, with the main events of each picked by hand beforehand, then one of those events leads in at least four of five.
- [x] **Every country.** Given any of the world's countries, when the reader picks it, then the page shows sites, one of the texts of item 10 or that its list isn't ready yet, never an empty list, and "Add a site" is there.
- [ ] **Checked.** Given a list, then every site on it passed item 11 in the last 40 days, and has a publisher, a language, a neutral line and the date its terms were read. A test fails when one is missing.
- [ ] **A subject.** Given a subject without a source of ours, when the reader ticks a site and taps "Add", then the next Edition has that Section with stories from it.
- [ ] **Joined well.** Given hand-labelled headlines in Dutch, Turkish, English and German, then no two different events become one Story, and at least 70% of the pairs about one event are found, as in spec 003.
- [ ] **Limits.** Given a feed with full stories and pictures, then a ticked site shows whole sentences of at most 300 characters together (the whole summary for the publishers in `CappedSites.ts`), and two stories per publisher in a Section. A picture comes from the feed, and a site whose pictures are switched off shows none.
- [ ] **Private.** Given any choice, then our server gets the same requests as without it, checked by a test.
- [ ] **Out.** Given a publisher who asked us to stop, then the next Edition doesn't print it, also for readers who had added it, the Section says so, and the phone doesn't ask that site again. It may ask once more on the morning the new list arrives.
- [x] **Already there.** Given a ticked site that feeds another Section, or a Paper with 20 sites, then nothing breaks, nothing moves, and the page says why.
- [ ] **On time.** Given nine feeds of which three don't answer, then the paper is there within five seconds and names the three.
- [ ] **Old and new.** Given a pool without lists, or an app from before this spec, then everything works as today.
- [ ] **Fast.** Taps answer within 100 ms while the paper prints. `pnpm budget` passes, and no package is added.

**How we'll know it worked:** Deniz reads editions made from the real feeds, one per country, and finds the day's main news on the front page. The app counts nothing.

## States

Loading: the lists are usually on the phone with the pool. Error and offline without a saved pool: "The list of sites didn't arrive", with "Try again" and "Add a site". Empty: with no site ticked, "Add" waits for one. A site that doesn't answer: the end of the paper names it (spec 017). Largest text: the neutral line goes under the name. Dark: drawn with the page. VoiceOver: country, then each site as a tick box with its language and line.

## Out of scope

- Cities, and finding a site by name. A regional site can be on its country's list.
- A main story that we checked by hand for every country. We do that for the first five; elsewhere the rule of item 7 decides.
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
2. **The first five lists,** with their ticks, come to you together, and you say yes site by site, before they reach the app.
   - **And the other countries?** Some 1,000 rows are too many to read. **Answered by Deniz, 31 December 2026:** they come in the groups under "Building order", and you give each group one yes. For each you get one page: how many sites per country, every site run by the state, and every country with few or none. The full list is a tap away. Nothing goes live before that yes.
   - **And the subjects?** **Proposed:** one group, with every site named.
3. **Who decides what a site's neutral line says,** above all "Run by the state"? **Proposed:** we use it only where an independent source says so, such as the State Media Monitor, and the page names that source. You see every line together with the lists.
4. **Before the App Store,** someone qualified looks at this together with spec 017's question about readers' own feeds. **Proposed:** the beta may start before that.

## Building order

1. `packages/core`: joining events in one language, the main story, the limits. Deniz saw what leads at the saved moments on 1 January 2027, and changed how an event that goes on is counted (item 7).
2. The lists in their own file, after the yes to question 2, and a way to switch off one site's pictures (item 6). Each site has its publisher's name there, so two addresses of one publisher, such as `bbc.com` and `bbc.co.uk`, count as one. The file beside the pool and the switch for pictures (`sitesWithoutPictures`, carried by the pool) came first. Then the lists of the first five countries, in `services/edition/src/SuggestedSites.ts` (Deniz said yes to them on 1 January 2027). Not in it yet: approved sites whose feed must first be shown to hold twelve hours in the morning, whose terms are unread, or whose right feed isn't known. The phone fetches them with the page (step 3).
3. The page, after its drawings, with the words in "Why is this here?". There the event's publishers take the place of "Only this site reported it", which counts new stories only. For the main story the page also says that it leads because most publishers have it, not because it scored highest, and that it shows the newest report, which may not be the most trusted site's. Measure there how long joining holds up a tap on a phone, with 20 sites of 100 stories.
4. The website's words.

**Which countries first** (Deniz, 31 December 2026). The page opens with all of them. Until a list is ready, its country says so: "Our list for France isn't ready yet. You can add a site you know.", then "Add a site".

1. The Netherlands, Turkey, the United Kingdom, the United States and Germany. Their lists don't wait for the rest.
2. The other 25 countries of the European Union, with Ukraine and Morocco: with Turkey, the [three largest groups of non-EU citizens](https://ec.europa.eu/eurostat/statistics-explained/SEPDF/cache/1275.pdf) living there.
3. Every other country with eight candidates or more.
4. The rest.

The subjects come after the first group, because many of their feeds are from the same publishers.

## Findings while building

**How far the open lists reach** (31 December 2026, 197 countries, papers that haven't closed): 96 have eight candidates or more, 39 have three to seven, 40 have one or two, and 22 have none, among them Malta, Botswana and Mauritius. That says more about the list than about those countries. How many candidates have a working feed isn't known yet. For the subjects, awesome-rss-feeds has feeds for about eleven of the sixteen that our own sources leave empty; there are none for work, law and crime, education, family, and ideas and religion.

**How stories are joined** (`packages/core/src/Events.ts`; numbers in `Constants.ts`, under `event`). The rule of spec 003 counts shared words and works on English. This one weighs each word by how few of the morning's stories hold it, counts headline words double, and compares only a word's first seven letters, because Turkish, Dutch and German change its ending. So it needs no word lists. A language written without spaces would need another way.

- One publisher's stories join only around an event that another publisher has too. By themselves they may share a template, such as twelve horoscopes.
- A story joins a group only when it is like most of it, so a round-up of the news doesn't tie two events together.
- Two headlines in which the code finds the names of different places or people never join, however alike they are: "Fire in Tilburg", "Fire in Rotterdam" (`Names.ts`), also not through a third headline that names none. What a name is shows in the day's own stories: a word that nearly always has a capital. German gives every noun one, so there the word before it tells: "in Kassel", and "bei Kassel" when nothing follows "in"; a word that has an article in four of ten uses that day or more, "in einem Wohnhaus", is a thing and no name. After "im" that says nothing, because "der Iran" has an article too: there every word counts as a name, so "im Krankenhaus" and "im Klinikum" part two reports about one fire. Of ten invented pairs of different events, nine joined before and none does now. Of nine new ones, made afterwards, one still joins. Of the 201 pairs found in the real headlines of 31 December 198 are still found (of 234), and five groups instead of six hold a story about another event. It also parts some stories about one event, when one site names the region and another the city, such as "Bayern" and "München", or in German when they name another kind of building in the same city and the day's stories hardly have that word with an article: then the paper tells the event twice, which is better than hiding another one. It misses a name now and then, so two events can still join, for example "in Sicherheit" hides the place in "Feuer bei Kassel: Bewohner in Sicherheit". It can't help in a script without capitals, or when a headline has a capital on every word and no other story uses the name.
- An event with news since the last Edition is told by its new stories only, so the paper doesn't show yesterday's.
- What the last Editions printed takes part in the joining, so an event isn't told again from another publisher until there is something new about it.
- Only an event that a publisher wrote about in the last 24 hours can lead. Right after a reader adds sites, everything is new to the phone, also a story of three days ago.
- **Deniz judged the last three on 1 January 2027,** by what led at five saved moments. The second and third stay. The first counted only the publishers with a new story, so a big event that one site followed up lost to a small one that two had. Now the new stories are still the only ones printed, but every publisher that had the event in the last 24 hours counts. A story that is new to the phone counts whatever its age, as before, so that a reader's first paper knows the big events of the days before. In nine papers for a reader who had the one before, a main event then led in seven instead of five. Those are two days around New Year, and the change was tried on the same days that showed the problem.
- A paper printed after its hour counts every report from after that hour as made at the hour, so that none is newer than the paper. Between those the report's own date decides which one the lead shows.
- The lead shows the newest report of its event, whatever trust its publisher has, because by spec 003's order the headline could be a day old. Other stories keep that order.
- **At the five moments, a reader's first paper led with a main event** five times of five in Turkey, four in the United Kingdom and in the United States, and two in Germany. In the Netherlands it did at all three moments for which both ticked sites' feeds were there. So "Main news" isn't met for Germany: with two ticked sites, any subject that both have can lead. It needs a third before its list is used. The feeds were not all fetched at the moment itself.
- The reader's rules decide first: what they left out never joins or counts.
- A summary that the feed cut short ends at its last whole sentence.
- **The page** (`CountriesScreen.tsx`, `CountryScreen.tsx`). Its lists come from the phone when the reader's own Paper keeps them up to date, and are fetched when it is opened otherwise. All 197 countries at once held up a tap, so the first twelve without a list are drawn first and the others follow; the whole list stays, hidden, while the reader types. In a browser slowed down four times, the longest pause when opening it went from 169 ms to 57 ms, and when the field is emptied from 222 ms to 62 ms. Not measured on a phone.
- In a browser the address of that page holds the country (`/edit/country/TR`), so a reload tells it to the server that the app comes from. That is the reader's own computer today. To solve before the browser version goes online (spec 025).
- "Why is this here?" says of such a site that the reader added it from one of our lists, names the publishers that have the event, and says of the main story why it leads. The Edition bundle carries both facts (`suggested`, `leads`); an older app ignores them.
- It runs only in a Paper with a site that the reader ticked. Every other Paper prints as before.
- With 373 stories from nine feeds it takes about 50 ms on a cloud machine without a compiler, and about 95 ms there in the engine that the iPhone app uses. Not measured on a phone.
