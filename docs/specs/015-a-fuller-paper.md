# 015 — A fuller paper

Status: Building. Deniz merged this brief on 25 Dec 2026 (#101), which is the OK to build it. Part A comes first, then taking a source out, then part B. Deniz said yes to the five new sources on 25 Dec 2026 (decision 2).
Milestone: before the first public beta
Design: none. No screen changes, except one line in "Why is this here?" and one in the Paper's rules. The look is spec 016.

## Why

There is too little to read in the paper (J2). With today's sources and rules, The Morning Brief has room for 26 stories, and on the mornings of 22 to 25 Dec 2026 it fills 9 to 15.

**Who has it, and how we know:** one reader, Deniz, 25 Dec 2026, who found the paper empty and missed AI news in Technology. The rest is our own counting. That other readers feel the same is **a guess**. Cheapest check: ask the first five beta readers how much there was to read, before any other question.

**What we found:**

- None of Technology's five sources is about AI. Three that do write about it only feed other Papers.
- A higher number per Section barely helps, because a source gets at most two stories in a Section.
- Weekends are as quiet as Christmas: 11 new stories from all our sources on Saturday 19 Dec, 5 on Sunday.
- A Section built from words, such as "AI", stays empty, because the Section that owns the source always wins.

## What to build

**Part A: use what we have**

1. **Fill the gaps.** Places left after the new stories go to stories first seen in the last three days that this Paper didn't print in its last three Editions. New stories always go first, also on the Front Page. For a reader's own Paper, the phone keeps the list of what it printed. What the reader got on earlier mornings in the Starter Paper it was copied from, in the Editions the phone keeps of it, doesn't fill a place either.
2. **The closest match decides the Section:** first a word the reader chose for it, then a feed about one subject (The Conversation's technology desk), then a general feed (its UK edition).
3. **The Morning Brief:** News goes from 6 to 8 places. Technology becomes **Science and technology**, with 6 places instead of 5, for EFF, The Conversation's technology desk, Parliament's science office, NCSC and Futurity. NASA, ESO and NSF stay in The Technology Ledger only. With NASA in both, about two thirds of the Ledger would be in The Morning Brief too.
4. **"Why is this here?"** says it: "There was room, and this paper hadn't printed it yet." The Paper's rules say it too: "New stories come first. Places they leave go to stories from the last 3 days that the paper hadn't printed." The front page's line says there that it takes new stories before older ones.

**Part B: new sources, and an AI Section** with 5 places in The Morning Brief. These five and no others (decision 2): a new source reaches the live database, so each needs Deniz's yes. We read the terms on 25 Dec 2026; this is not legal advice.

| Source | For | Terms | Adds, 22 to 25 Dec |
|---|---|---|---|
| [Epoch AI](https://epoch.ai/atom.xml) | AI | [CC BY](https://epoch.ai/gradient-updates/keeping-up-with-the-gpts) | 4 stories |
| [The Conversation, AI topic](https://theconversation.com/topics/artificial-intelligence-ai-90/articles.atom), only stories that mention AI (10 of the last 50 don't) | AI | [CC BY-ND, with conditions](https://theconversation.com/us/republishing-guidelines) | 2 |
| [UK science and technology ministry](https://www.gov.uk/government/organisations/department-for-science-innovation-and-technology.atom) | Science and technology | [Open Government Licence](https://www.gov.uk/help/terms-conditions) | 2 |
| [The Conversation, Canada](https://theconversation.com/ca/articles.atom) | World | [CC BY-ND, with conditions](https://theconversation.com/ca/republishing-guidelines) | 8 |
| [The Conversation, Africa](https://theconversation.com/africa/articles.atom), without its French stories (at least 9 of the last 50) | World | [CC BY-ND, with conditions](https://theconversation.com/africa/republishing-guidelines) | 4 |

5. **Taking a source out.** When a publisher asks, the next hourly run leaves the source out of every new paper. Within a week, its stored stories and every published file that holds one are deleted. Today some of these stay for 30 days or for good. Each such deletion needs Deniz's yes.
   - **How:** take the source out of the seed catalogue and the Starter Papers, and add its id to `packages/core/src/WithdrawnLicences.ts`. That file always waits for Deniz, whose merge is the yes. The next hourly run deletes the source, its stories and its fetch log from the database. It then takes its stories out of every published paper, story pool and shelf.
   - **As built:** a published paper is rewritten without those stories instead of deleted, so that nobody's paper goes missing that day. A file that can't be read is deleted.
   - **Copies in the delivery network** last at most a day, because published files are now cached for a day and not a year. Dated papers from before this change may be cached for longer. A paper already on a phone stays until it's replaced.
6. **One publisher takes at most two places on the Front Page.** Its feeds count together there, because a reader sees one name: ours by the publisher's name in `packages/core/src/SourceNames.ts`, those the reader added when their stories open at one site. The other stories stay in their Sections, so the paper loses none. In a Section the limit stays two for each feed, and two for each publisher among sites that we suggested (spec 022).
   - **In the reader's own Paper** a publisher may fill Front Page places that would otherwise stay empty, at most three from a Section and two from a feed. Other publishers go first, also with older stories. Otherwise a Paper made from three feeds of one newspaper would have two stories on its Front Page instead of five.

**What it gives.** Stories in The Morning Brief at about 06:30, from the real paper builder with these rules:

| | 22 Dec | 23 Dec | 24 Dec | 25 Dec |
|---|---|---|---|---|
| Today | 15 | 14 | 12 | 9 |
| Part A | 16 | 17 | 18 | 13 |
| Parts A and B | 24 | 23 | 21 | 16 |
| of which in the AI Section | 2 | 3 | 0 | 1 |

**How it should feel:** something to read in almost every Section, and still an end after about 20 minutes. Never padded: if nothing fits, the place stays empty.

## What speaks against it

- **Much of the paper would come from one publisher.** The Conversation goes from seven feeds to ten, and its share of The Morning Brief from 2 in 10 stories to almost 4 in 10. It agreed for the free app only (decision 2). Its text licence doesn't cover the pictures. If it changes its mind, all its feeds go.
- **AI stays small:** 1 to 3 stories on ten of the eleven mornings of 15 to 25 Dec, and more analysis than news. The day's headlines need permission from publishers, or the reader's own sources (spec 017).
- **Full isn't the same as worth reading.** Some of what fills a gap is a dry government paper.

## Acceptance criteria

- [ ] **New first.** Given more new stories than places, then no older one is printed. Given places left, then unprinted stories of the last 72 hours fill them, with at most two per source in a Section altogether, and none leads the paper while there is a new one.
- [ ] **Never twice.** Given a story printed in one of the Paper's last three Editions, also from a sister feed, then it doesn't fill a gap.
- [ ] **Closest match.** Given a story in a general and a subject feed of one publisher, then it is printed once, in the subject feed's Section. Given a reader's Section with the word "AI", then stories that mention AI go there.
- [ ] **Same on the phone.** The phone prints what the server prints from the same stories. A build already on a phone still reads every paper. The pull request gives the size of the story pool before and after.
- [ ] **Not alike.** Given every hour of an ordinary week, then The Morning Brief shares its main story with The World Desk, and with The Technology Ledger, in at most one hour in eight each, and prints at most 60% of either one's stories. On 22 to 25 Dec it was 7 and 9 of 94 hours, and 50% and 54%.
- [ ] **Left out.** French stories and AI-topic stories that don't mention AI are never stored. If we can't tell them apart reliably, that feed isn't added.
- [ ] **Taken out.** Given a source removed on request, then within a week no table and no published file holds a story of it.

**How we'll know it worked**

1. **An ordinary week.** Every count here is from Christmas time. We count again in the first ordinary week with both parts live, at the earliest 4 to 10 January 2027, weekend included: at least 20 stories on an average working day, 12 at the weekend, and "Not alike" met. If not, Deniz gets the numbers before any limit changes. This is also the January check of spec 007, decision 13.
2. **Deniz reads it for a week** and marks what wasn't worth printing. If that is more than one story in four, sources go before new ones come.
3. **Five beta readers:** at least four say there was enough to read. The app counts nothing.

## States

Unchanged. The web reader keeps nothing between visits (spec 004), so a reader's own Paper can fill a place there with the same story twice. The new line wraps at the largest text, and VoiceOver reads it after the publishing time.

## Out of scope

- The look and the Front Page's size (016), sources readers add (017), choosing subjects at first launch (018), sport news (no permitted source found), and paid news services.
- **An AI Section in The Technology Ledger:** with the same sources, it led with The Morning Brief's main story in 23 of 94 hours.
- **EDRi, Our World in Data, the European Commission's digital news:** 2 or 3 stories each in eleven mornings. **Access Now:** unclear whether its licence covers articles.
- **Publishers we ask for permission,** such as Tech Policy Press. None is a source until it agrees and Deniz says yes. Two stories per source in a Section stays the limit, because our emails promise it.

## Tenet check

- Engagement used for selection? No: the Paper's rules, the articles, the time, and what the Paper printed before.
- Notification, badge or infinite surface? No. Every Section keeps its limit.
- Delays the first story? No.
- Performance risk? The story pool grows, only for readers with their own Paper.

## Decisions

1. 25 Dec 2026, Deniz: fill the paper first, with better use of our sources, then with open-licence sources and an AI Section. The public beta waits for this, the warmer look and adding your own sources.
2. 25 Dec 2026, Deniz, by decision card: all five new sources in part B may be added, and Deniz asks The Conversation by email. The card showed only its US terms. We read the stricter UK page afterwards, so its three new feeds go into a pull request of their own, which waited for The Conversation's answer (Deniz, 26 Dec 2026).
   - **The Conversation said yes by email,** by 28 Dec 2026: to the headline, author, summary and link in the free app, at most two stories a day from each feed in a Section. A paid version asks again first. Its stories keep their pictures (Deniz, 28 Dec 2026).
3. Chosen while building on 25 Dec 2026:
   - **The UK science ministry is not added.** [GOV.UK says](https://www.gov.uk/government/organisations/department-for-science-innovation-and-technology) it existed until 2026, and its feed only lists documents. The table above counted two of those. A successor's feed would be a new source.
   - **The AI Section starts together with The Conversation's AI topic.** With Epoch AI alone it would have had no story on 75 of the 112 mornings since 5 September, so Epoch AI stood in Science and technology until then.
   - **French stories in the Africa feed** are recognised by everyday French words and the space before a colon or question mark. On 25 Dec 2026 that found all 9 French stories in the feed and none of its 41 English ones.
4. 26 Dec 2026, Deniz said yes to four choices made while building:
   - What the reader got in the Starter Paper counts as printed for the Paper copied from it (item 1), so the phone keeps the last three Editions of every Paper. Other Starter Papers don't count: a reader who also reads one of those can see an older story of it again.
   - Of two reports with the same trust, the one from a feed of the story's Section is shown, even when the other has a picture or a summary (spec 003, item 7). Otherwise a story placed by a subject feed would name the general feed as its source.
   - On a phone that hasn't kept earlier Editions, such as a new one, the first own Paper keeps the day's new stories, but its older ones can differ from the Starter Paper's: the phone can't know what that paper printed on the days before. In the simulator check 8 of 14 stories stayed and 6 were replaced.
   - On the web, which keeps no Editions, a reader's own Paper can fill a place with the same story twice.
5. 29 Dec 2026, Deniz, by decision card: at most two Front Page stories from one publisher (item 6). That morning, a quiet one, The Conversation had 11 of The Morning Brief's 16 stories and 4 of the 5 on the Front Page, because its ten feeds counted as ten sources. The card was about The Morning Brief and didn't mention the reader's own Paper.
6. 30 Dec 2026, Deniz, by decision card: in the reader's own Paper one publisher may fill Front Page places that would otherwise stay empty (item 6). Other publishers still go first, also with older stories. The card's example was a Paper of 20 stories from three feeds of one newspaper, whose Front Page would go from five stories to two.

## Open questions

None.
