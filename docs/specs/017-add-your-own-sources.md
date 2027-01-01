# 017 — Add your own sources

Status: Approved (denwz/masthead#102, merged by Deniz 25 Dec 2026). Built in #104, #110, #111, #114, #118, #121, #123 and, for the website's texts, #124 (28 Dec 2026). Open: Hindi and Japanese sites, the time a tap takes on a real iPhone while the paper prints, printing in the background and VoiceOver's voices there, with the next TestFlight build.
Milestone: before the first public beta, after spec 015 (a fuller paper) and the first step of spec 016 (a warmer paper)
Design: four drawings, shown to Deniz with this spec. They use publishers' real headlines, so they are not in this public repository.

## Why

A reader can only choose from our list of sources, and few publishers let us print their stories. So the paper has almost no daily AI headlines and no Dutch or Turkish newspaper (J3, tenet 1).

**Who has it, and how we know:** Deniz, on a real iPhone, 25 Dec 2026: asked for AI news, for news in a reader's own languages, such as Dutch and Turkish, and for the TLDR newsletters. That others want this is **a guess**. Cheapest check, before we build: ask five beta readers for three sites each that they read, and try all fifteen. Go on if at least ten work.

**What we found:** we tried the plain address of 23 news sites in nine languages. 14 led to their stories, NOS, TechCrunch, Evrensel and TLDR among them; two refused our test machine. For bianet, TLDR AI and TLDR Product, the reader has to paste the address of the feed (the list of new stories that a site publishes for apps). While building we found that following a page's own links makes bianet work too.

## What to build

1. **Type a site.** "Add a source" on a Section's page gets a field for a web address, above our checked sources. The phone finds the feed: at that address, in what the page announces, at `/feed`, `/rss`, `/rss.xml` or `/atom.xml`, or in the page's own links to a feed. If there are several, the reader picks one.
2. **See it first.** The next page shows the feed's name, language and three newest stories, and says that the phone fetches them straight from that site and that we haven't checked its terms. "Add to Nederland" puts it in the Section the reader came from.
3. **It works like any source:** trust, muting, words, the front page, and "Why is this here?", which adds that the reader added it. We print the feed's own headline, picture and summary, unchanged (a site that we suggested has a shorter summary: spec 022, item 5), or the first paragraph when the feed holds the whole story. The rest opens at the publisher, or after a tap here (spec 024). TLDR's feeds give one headline per issue: one line in the paper.
4. **More than two stories from one source.** Our own sources keep their limit of two in a Section. A reader's own source may also fill places that would stay empty, up to the Section's number. Otherwise a Section with only NOS prints two stories. A site that we suggested stays at two (spec 022, item 5). A few publishers are an exception (`CappedSites.ts`): no feed of theirs goes past two, also not one the reader added. All those the reader added count as one feed, and as one with each of ours from that publisher.
5. **Any language.** Each source has a language, which the reader can correct, because feeds get it wrong. VoiceOver picks its voice by it, and Arabic and Hebrew stories read from the right. Letters our typefaces lack come from the phone's own. A reader's words match whole words in every script ("istanbul" finds "İstanbul"), or anywhere in languages without spaces, such as Japanese. The editor says that a word with another ending doesn't match.
6. **New means new to this phone,** whatever its date says, because TLDR dates an issue hours before it appears. Stories over three days old stay out. Spec 015's rule for filling gaps applies. Stories join others only when they share an address, or, in a Paper with a site that we suggested, when they are about the same event (spec 022, item 7).
7. **The paper comes on time.** The phone asks for the feeds and our story pool together. The paper waits for feeds at most two seconds longer than for the pool, and five in all; in the background a feed gets 15. A late feed isn't added that day, because a printed paper doesn't change. The end of the paper says so ("Evrensel didn't answer this morning"), and so does the source's row in its Section. The morning notification stays as it is.
8. **A feed that has stopped,** gone or without a story for three months, says so when it is added and later.
9. **Safe with any feed.** Only `https`, and nothing inside the reader's home network, also after a redirect. At most 5 redirects, 2 MB and the 100 newest stories. Plain text, no cookies. At most 20 sources of one's own.
10. **A publisher can say no.** The pool carries a short public list of sites that asked us to stop. The app doesn't fetch those, and says why.

**Look and feel:** type, look, add. The next morning the stories sit in the paper like all others.

**Who sees what.** The site sees the phone's IP address, the time and the app's version. iOS may also show it the mark (ETag) of its last answer, by which a site can tell that the same phone is back. We see nothing new: addresses, languages and Sections stay on the phone.

**What it changes elsewhere.** The privacy policy, terms and support page say that we show stories under each publisher's licence, so they need new words, approved by Deniz before the app has this. No database change and no monthly cost. The server's feed library doesn't fit in the app (2.82 of 2.6 MiB), so the phone gets a small reader of its own (2.43 with its parser), tested on the same sample feeds.

## Decided while building

1. **Direction comes from the letters,** not from the language a feed claims: a headline whose letters are mostly Arabic or Hebrew reads from the right. Feeds often say "English" by mistake. The language only picks VoiceOver's voice.
2. **A feed that is empty or has stopped can't be added.** The page says so, with the month of its newest story, and how to look for another address.
3. **The name can be changed before adding,** together with the language, because feeds have names like "TLDR AI RSS Feed". Afterwards the Section's page changes the language; for another name, the reader removes the source and adds it again.
4. **The language is picked from a list** of about ninety, by its English name or its own ("Turkish" or "Türkçe").
5. **"Why is this here?" gives a story its own time,** also when the site published it after the paper's hour, which happens when the reader opens the paper late.
6. **The same headline every day is not the same story.** Some feeds call each issue "The news of today" and give nothing else. For a reader's own source without summaries, only the address tells two stories apart.
7. **A tap never waits for the whole paper.** The phone reads each story's words ahead of printing, story by story. When our own server is late, sites are asked again only once there is a paper to print.
8. **Pictures follow a site's redirects by themselves** in the picture library. The builds for readers refuse plain `http` to bare numbers from iOS 17 (denwz/masthead#114). What is left is in `docs/SECURITY.md`.

## Acceptance criteria

- [x] **Three cases.** Given TechCrunch's AI feed, NOS, bianet and TLDR AI in one Paper, then the next Edition prints each in its Section, TLDR as one line per issue.
- [ ] **Any language.** The same with an Arabic, a Hindi and a Japanese feed: words match, the direction is right, and nothing is cut at the largest text. English papers come out as before.
- [x] **Slow, broken or hostile.** Given a feed that is slow, empty, malformed, too big, endlessly redirecting or gone, or that carries scripts, nested entities, `javascript:` links or a home-network address, then the paper is there within five seconds, none of it runs, and the end of the paper names the source that is missing.
- [x] **Private.** Given any source, then our server gets the same requests as without it, checked by a test.
- [x] **Never twice.** Given a printed story that the feed still lists, then no later Edition prints it.
- [x] **Kept.** Given a Paper made before this version, then it opens unchanged.
- [ ] **Fast.** With 20 feeds a tap still gets its answer within 100 ms while the paper prints. `pnpm budget` passes.

**How we'll know it worked:** for a week, a paper with AI, Dutch and Turkish Sections has stories in each on at least six of seven mornings, and Deniz wants to keep it. Then four of five beta readers add a site they already read within a minute, without help. The app counts nothing.

## States

Loading: "Looking at nos.nl…", with a way to cancel, 15 seconds at most. A paper with sites of the reader's own that isn't there after half a second says that it is being printed and what it waits for; spec 004 keeps that page empty for every other paper. Nothing found: what to look for on the site. Error: items 7 and 8. Offline: the saved paper has these stories; adding says it needs a connection. Largest text, dark and VoiceOver as in the editor today.

## Out of scope

- A list of suggested feeds, or finding a site by name. If a later spec brings one, it uses the same "add" step.
- A place stored on each source: nothing uses it yet, a Section can be named after a place, and it can be added later without breaking a paper.
- Whole TLDR issues, newsletters by email, and full stories from these sources: each needs the publisher's yes.
- Importing a list from another app (OPML), sites with a login, translation, and letters the nameplate lacks.

## Tenet check

- Engagement used for selection? No, only the reader's own choices.
- Notification, badge or infinite surface? No. Sections keep their number.
- Delays the first story? By two seconds at most, only for readers who add sources.
- Performance risk? Large feeds and app size, both in the criteria.

## Open questions for Deniz

1. **Do publishers accept feeds that a reader adds?** We don't know, and this spec doesn't answer it.
   - For: the reader chooses the source, the phone fetches it for that one reader, and we store and pass on nothing.
   - Against: we make the app that shows it. NOS allows only private, non-commercial use of its feeds. bianet reserves all rights. TLDR's terms don't mention feeds. A paid Slowpaper would make this harder.
   - Apple asks that an app is [permitted to show what it takes from others](https://developer.apple.com/app-store/review/guidelines/) (5.2.2). It may also see "any address" as [open web access, rated 16+](https://developer.apple.com/help/app-store-connect/reference/age-ratings).
   - **Proposed:** build it and use it in the beta, and get an answer from someone qualified before the App Store.
2. **Show pictures from these sources?** They make the paper livelier, but many belong to agencies whose terms we can't see. **Proposed:** yes in the beta, and decide again with question 1.

## Building order

Four pull requests: words in every script (`packages/core`), reading feeds safely, printing them, the screens. The website's words get one of their own, and `docs/SECURITY.md` changes with the code.
