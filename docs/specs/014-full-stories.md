# 014 — Full stories in the paper

Status: Building. Deniz approved the plan on 25 Dec 2026 (decision 1).
Milestone: before the first public beta
Design: every state of the page was drawn, and Deniz approved the drawing on 25 Dec 2026 (decision 3).

## Why

A story stops after its first lines, and the rest is on the publisher's site, where ads and pop-ups break the calm (J2, tenet 7).

**Who has it, and how we know:** Deniz, on a real iPhone, 25 Dec 2026. The story was one of Today's Document, whose Tumblr page loads an ad service and asks to open the Tumblr app. That other readers mind is **a guess**. Cheapest check: ask five beta readers about the last story they opened, without naming the problem.

**What we found:** the app already asks for Safari Reader, but Safari loads the publisher's page and decides itself whether Reader fits. Several publishers also send the whole story in their feed under an open licence, and we keep only its word count. In the papers of 23 to 25 Dec (06:00 UTC), at most this many stories could be whole:

| Paper | Stories | First step | All clear licences |
|---|---|---|---|
| The Morning Brief | 46 | 9 | 17 |
| The Technology Ledger | 22 | 16 | 16 |
| The World Desk | 32 | 0 | 6 |
| The Culture Review | 11 | 4 | 6 |
| Together | 111 | 29 (26%) | 45 (41%) |

## What to build

1. **The story goes on.** Where licence and feed allow it, the Article view prints the whole text under the standfirst. The big button goes.
2. **An honest end:** the author, where the story first appeared, the licence of its text, that the picture above can have other terms, that pictures inside it are left out, and a quiet "See it at Futurity".
3. **Whole or not at all.** Words and links stay as published. A story with a table, a video, a script or anything else we can't show keeps today's button. So does one whose text stops mid-sentence or says that the rest is behind a link, and one the source's licence may not cover: by a guest of EFF, or naming another licence or an earlier publisher. Left out: pictures, buttons, and the menus and links to other pages that some feeds put around the story. A headline or standfirst that the text repeats is printed once, and a headline the feed cut short is printed whole from the text.
4. **First step, five publishers:** EFF, Futurity, NASA, Wikimedia Diff and the U.S. National Archives. The Library of Congress and the UK Parliament libraries follow once Deniz likes the result. Others need a clear licence or a written yes.
5. **The text comes after the paper,** in a second file for each Paper and hour, and each pool. Everyone fetches the same file, so no server learns which story is opened. The Edition or pool names the file (`textsPath`), and is published without it when the texts fail. All these files are in one folder, so a run finds each one, also after a failure. A file goes when its Edition or pool goes (7 and 2 days), and caches keep it for an hour. When a source stops allowing full texts, the next run deletes every such file.
6. **All other stories** keep Safari Reader, until spec 024 prints them from their publisher's page. First, we open three from every source on an iPhone and note where Reader fails. Deniz decides whether those sources stay.

**Look and feel:** you keep scrolling, and the story is simply there.

**What it changes:** one new database column and the licence mode of five sources, a migration Deniz approves first. `/terms` and `/privacy` say full stories open on the publisher's site, so they need new words, approved by Deniz. These stories also work offline. The server prepares the text, because the app has under 7 KB left of its 3 MiB with this part. The app part needs room first.

## Acceptance criteria

- [ ] **Whole.** Given a story from the five publishers that item 3 allows, when it is opened, then the feed's text is there in full, in order, with its links, and nothing is printed twice.
- [ ] **Credited.** Given such a story, then its end names the author, publisher and licence, and links to the last two.
- [ ] **Only where allowed.** Given a `link_only` source, then its text is in no table and no published file. Given a source set back to `link_only`, when the next run ends, then its texts are deleted from both.
- [ ] **As fast.** Given a new install, then the first story comes no later than before, and tap-to-article stays within 100 ms.
- [ ] **Small.** `pnpm budget` passes. If it can't, stop and ask.

**How we'll know it worked:** Deniz reads The Technology Ledger for a week and wants to keep it. Then at least four of five beta readers, shown one story of each kind, prefer the one in the paper. The app counts nothing.

## States

Until the texts arrive, after an error or offline without them: today's Article view, and no text jumps in while someone reads. Largest text wraps, dark is the night edition, and VoiceOver reads headline, credits, text, end.

## Out of scope

Copying or cleaning publishers' pages, blocking their ads (ADR 0006), pictures inside stories, new sources, and asking publishers for permission, which is Deniz's to do.

## Tenet check

- Engagement used for selection? No, and being whole never moves a story up.
- Notification, badge or infinite surface? No.
- Delays the first story? No, the texts come after it.
- Performance risk? Long stories and app size, both in the criteria.

## Decisions

1. 25 Dec 2026, Deniz: build it, before the first public beta, starting with the five publishers. The design, the database change and the new website texts each come back for approval.
2. 25 Dec 2026, Claude: the server reads the feed's HTML with `parse5`, which reads it exactly as a browser does. It never reaches the app.
3. 25 Dec 2026, Deniz: the page as drawn. The story runs on in the paper's own type, with its links underlined; a hairline, the credit and "See it at Futurity" close it.
4. 25 Dec 2026, Claude: whether a story is whole is decided when it opens. Texts that arrive while it is being read are there the next time.

## Open questions

None.
