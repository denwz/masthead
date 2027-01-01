# 008 — Why is this here?

Status: Building (branch feat/008-why-is-this-here)
Milestone: M2
Design: signed off on 19 Dec 2026 (decision 5): direction B, the ledger, in docs/design/008-why/. Screenshots of every state, in light and dark, at default and largest text, drawn on the iPhone 18 Pro simulator from the real Morning Brief of 20 Dec, with a sample story for the reasons no Starter Paper gives yet (decision 9). The three directions of the round are there too (`round-*.png`). The prototype is on the unmerged branch `spike/008-why-prototype`, a reference and never imported.

## Why
Tenet 1 is "The reader is the editor", and its test is that every story can explain "why is this here" using only the reader's own settings. J3 asks for **"Why is this here?"** on every story: it shows the rules that placed it, with one tap to adjust them (docs/02-product-spec.md §2). The experience tenet "Explain, don't hide" asks the same of every automated choice.

The explanation already exists. Since spec 003, the assembler records structured reasons for every story: the Section it matched and how, the source's trust tier, how many of the Paper's sources covered it, when it was published, whether a source cap moved it to another source's article, and its place on the Front Page. Spec 004 carries these reasons in every Edition bundle, but nothing shows them.

This spec puts those reasons in front of the reader, in the paper's voice, from the Edition already on the phone. M2's editing (own Papers, sources, rules) comes later, so this spec explains. It does not adjust yet.

Today every reader reads a Starter Paper (spec 007). Its rules are the Starter Paper's definition, which the reader chose on the shelf: which sources feed which Section, and how many stories each Section takes. No Starter Paper has keyword rules, and every source is "normal". The words must be true for that, and still work when a reader has their own Paper with keywords and trust tiers.

## User stories
- As a reader, I want to ask any story why it is in my paper and get a plain answer, so that I can trust that nothing else chose it.
- As a reader, I want to see why a story is on the front page and not deeper in its Section, so that the paper's order makes sense to me.
- As a reader, I want to see all of my Paper's rules in one place, so that I know what my paper is made of before I change it.
- As the team, we want new kinds of reasons in later specs not to break older apps, so that M2's rules can ship without a forced update.

## What to build
1. **"Why is this here?" opens from the Article view.** It is a quiet text link under the primary action ("Read the full story at …"), so that action stays the screen's one primary action. It opens from the Article view only (decision 1). It opens a sheet over the story (decision 5): first at three quarters of the screen's height, with a grabber, and swiped up to full height. The sheet has the heading "Why is this here?", the story's headline in full, a heavy rule, then one row per line of item 2, each with a short label (Section, Place, Reported by, Published, Older story, Trust, Source) beside its text, divided by hairlines (decision 6). Under the rows come the closing line, in the reading size, and the link to the Paper's rules. Swiping the sheet down goes back to the story. It reads the story from the Edition already in memory, as the Article view does (spec 006, item 4). So it opens offline and within the 100 ms budget, and reads no file.
2. **The explanation, in the paper's voice.** These lines appear in this order, each from a reason in the bundle. The app writes the words; the bundle carries only the structure (spec 003). The examples below are for The Morning Brief:
   - **Section, by source:** "In Technology, because The Morning Brief's Technology section takes stories from NASA."
   - **Section, by keyword** (for M2; no Starter Paper has one): "In Technology, because it mentions “heat pumps”, a word Technology looks for."
   - **Place:**
     - on the Front Page: "On the front page, 2nd of 5. The front page takes new stories before older ones, each time the highest-scoring from as many publishers as it can: at most 3 from one section and 2 from one publisher." In the reader's own Paper it goes on: "Places that would stay empty can go to more stories from one publisher, at most 2 from one source."
     - otherwise: "4th of 6 in Technology."

     The rank comes from the story's position in the Edition. No score is shown as a number.
   - **Coverage:** "3 of the paper's sources reported it." With one: "Only NASA reported it."
   - **Recency:** "Published 07:12. Newer stories count for more: a story's weight halves every 12 hours." The time is written as the Article view writes it (spec 006, item 1): "Published 07:12", "Published yesterday, 21:40", or with the day named.
   - **Older story**, where present (spec 015): "There was room, and this paper hadn't printed it yet."
   - **Trust:**
     - when every source in the Paper has the same tier: "Every source in The Morning Brief counts the same."
     - otherwise, in the reader's own Paper: "You count NASA as trusted, so its stories count for more." Or: "… as occasional, so its stories count for less." Or, for a normal source among others that are not: "You count NASA as normal: its stories count neither more nor less." In a Starter Paper the Paper counts, not the reader: "The Morning Brief counts NASA as occasional, so its stories count for less."
   - **Source cap**, where present: "This is ESO's report, because NASA already has 2 stories in Technology."
   - **The closing line, always:** "Nothing else decides what's in your paper: not what you or anyone else reads, taps or shares."

   The words live in one module with tests, as the Edition's and the shelf's words do. They use the domain words (docs/02-product-spec.md §1) in lower case where they are ordinary English ("the paper", "section").
3. **No adjusting yet.** J3's "one tap to adjust" waits for M2's editing. Until then, the explanation ends with the closing line and the link to the Paper's rules. It makes no promise of features to come (decision 4).
4. **The Paper's rules** (decision 2). A view, reached from the explanation, lists the Paper's rules as they were when this Edition was printed:
   - each Section in order, with its story budget ("up to 6 stories") and its sources by name;
   - then the rules every Paper shares, in words: at most 2 stories from one source in a Section; new stories first, and what fills the places they leave (spec 015); the Front Page's quarter of the stories, from 5 to 11, at most 3 from a Section and 2 from a publisher, and in the reader's own Paper what fills the places left (spec 015, item 6); and what makes a story count for more (more of the Paper's sources reporting it, being newer), then trust: "Every source in The Morning Brief counts the same." when every source has one tier, otherwise "A source you count as trusted counts for more, and one you count as occasional for less.", or in a Starter Paper the sources by name: "Stories from U.S. National Archives (Today's Document) count for less in The Morning Brief." These come under the heading "Every section". A Section with no sources says "No sources."

   It opens as a modal over the sheet, headed "<Paper>’s rules" with "As this paper was printed." under it, and closes with "Close" at its top (decision 8). It ends after the last rule and the closing line (tenet 2).
5. **The bundle carries the Paper's rules** (decision 2). Today `bundle.paper` holds each Section's id and name, and `bundle.sources` names only the sources with a story printed. The bundle gains:
   - each Section's budget and source ids;
   - every source of the Paper by name.

   This way the rules shown are the ones this Edition was printed with, and the same view works for a reader's own Paper in M2. The fields are added to the bundle. An app that reads a bundle without them shows the explanation without the link to the Paper's rules.
6. **A reason the app does not know is left out, not fatal.** Today `parseEditionBundle` rejects the whole bundle when a reason has a kind it does not read. That means an app without M2's code would show "Today's paper hasn't arrived" on the day M2 adds a reason. Instead, an unknown reason is dropped and logged once per bundle. Every other field stays strict.
7. **Nothing is counted.** Opening the explanation or the Paper's rules is not recorded, logged or sent (tenet 9).

## Acceptance criteria
- [ ] **Words.** Given each kind of reason (section by source, section by keyword, trust in each tier, coverage of 1 and of more, recency today and on another day, source cap, Front Page rank), when the explanation is written, then it reads as in item 2. Tested in the module that holds the words.
- [ ] **Order and place.** Given a story on the Front Page, then the explanation gives its Front Page rank and the Front Page rule. Given a story deeper in its Section, then it gives the story's rank within that Section, counted from the Edition, with no score as a number.
- [ ] **Same tiers.** Given a Paper whose sources all share one trust tier, then the trust line is "Every source in <Paper> counts the same."
- [ ] **Opens fast and offline.** Given the Article view on screen, when "Why is this here?" is tapped, then the explanation shows without reading a file or fetching. With the network off, it opens the same way.
- [ ] **Every story.** Given every story in the fixture Edition, then its explanation has a Section line, a place line, a coverage line, a recency line, a trust line and the closing line.
- [ ] **The Paper's rules.** Given a bundle that carries the Paper's rules, then the view lists every Section in order, with its budget and its sources by name, then the shared rules, and ends. Given an older bundle without them, then the explanation has no link to the view.
- [ ] **Bundle.** Given `buildEditionBundle` for a Starter Paper, then `bundle.paper` carries each Section's budget and source ids, and the bundle names every source of the Paper. Tested in `packages/core` and `services/edition`.
- [ ] **Unknown reasons.** Given a bundle with a reason of an unknown kind, when it is parsed, then the bundle is usable, that reason is left out, and the parse reports it once. Given any other unknown or malformed field, then the bundle is still refused as today.
- [ ] **Accessibility.** Given VoiceOver, then "Why is this here?" is a link after the primary action. The explanation reads in the order of item 2, and its way back is reachable with the escape gesture. Given the largest accessibility text size, then every line wraps and nothing is cut.
- [ ] **Dark.** Given the night edition, then the explanation and the Paper's rules use the night palette.
- [ ] **Nothing counted.** Given the code that opens the explanation, then it records, logs and sends nothing about it. Checked in review.
- [ ] **E2E.** A Maestro flow opens a story from the fixture Edition, opens "Why is this here?", finds its Section line and closing line, and goes back to the Article view.
- [ ] **Checks.** `pnpm check` passes, and `packages/core`'s changes keep 100% branch coverage.

## States
- **Loading:** none. The explanation and the Paper's rules come from the Edition in memory.
- **Empty:** not possible. Every printed story has at least a Section, coverage and recency reason (spec 003). If one is missing, its line is left out, never filled with a guess.
- **Error:** an unknown reason is left out (item 6). The explanation always has the closing line. A story the Edition in memory does not hold shows the Article view's "Not in your latest paper" with "Close"; the Paper's rules without an Edition that carries them show "No rules to show" and "Open a story from your latest paper to see the rules it was printed with."
- **Offline:** the same as online.
- **Largest Dynamic Type:** lines wrap, with no truncation and no fixed heights. Each row's label sits above its text instead of beside it (decision 7).
- **Dark:** night palette.
- **VoiceOver order:** the heading "Why is this here?", the story's headline, each row read as its label and then its text in the order of item 2, the closing line, then the link to the Paper's rules. The way back is the escape gesture, which closes the sheet. In the Paper's rules: "Close", the heading, then each Section and the shared rules.

## Out of scope
- Changing anything: muting, weighting or adding sources, editing Sections, keywords or budgets (the rest of M2). Their words here (keyword, trust) are written now so the explanation is ready for them.
- Naming the other sources that reported a Story. The bundle carries one Article per Story and a count of sources (spec 006 left "Also reported by" out for the same reason).
- Showing scores as numbers, or the constants behind them beyond the halving time and the caps.
- Explaining why a story is **not** in the paper (the stories over a budget or outside every Section). That needs the assembler to keep what it left out, and it gets its own spec if readers ask for it.
- "Why is this here?" from the Edition itself, such as a long press on a story (decision 1).
- The web's own layout. The route works on the web as the Article view does.

## Tenet check
- **Does anything here use engagement for selection?** No. It shows the reasons the assembler already records, and those depend only on the Paper's settings, the articles and time (spec 003). Opening the explanation is never counted (item 7, tenets 1 and 9).
- **Does it add a notification, badge or infinite surface?** No. The explanation and the Paper's rules each end. Nothing new appears in the Edition.
- **Does it delay the first story?** No. It is reached from the Article view and loads nothing.
- **Performance risk?** Small. It reads the Edition in memory, as the Article view does, and is measured against the 100 ms budget. Item 5 adds a few hundred bytes to each bundle.
- **Respect the publisher (tenet 8).** The explanation names sources and quotes no article text.

## Open questions
None.

## Decisions (19 Dec 2026)
1. **"Why is this here?" opens from the Article view only**, as a quiet link under the primary action. A long press in the Edition is left out. Long presses are hidden, and the masthead's long press already opens diagnostics in development builds.
2. **The Paper's rules are in this spec.** A story's reasons make full sense only next to the rules they come from. So the bundle carries each Section's budget and sources, and every source's name. That makes the same view work for a reader's own Paper in M2.
3. **A short design round comes first**, as for specs 004, 006 and 007. It covers the explanation's form (sheet or end of the Article view) and the Paper's rules, in light and dark, at default and largest text, for sign-off before the build.
4. **Nothing stands in for "one tap to adjust"** until M2's editing exists. The explanation ends with its closing line and the link to the Paper's rules, with no "coming soon" promise.
5. **Direction B, the ledger, signed off.** Of three directions drawn on the simulator (an editor's note unfolding at the foot of the story, the ledger as a sheet, and an editor's column on its own page), the ledger keeps the story in view behind it and gives each reason its own ruled row, so a reader can find one reason at a glance. It is reached and left in one gesture.
6. **Each line has a short label**: Section, Place, Reported by, Published, Trust and Source, in the byline face and the muted ink, with the line's words beside it in the reading face. The labels are the only words the ledger adds to item 2.
7. **At the largest text, each label sits above its text**, so the text keeps the sheet's full width. The story's headline is shown whole at every size.
8. **The Paper's rules open as a modal over the sheet, with "Close"**, so going back from the rules returns to the explanation. The screenshots show the Starter Paper's description after "As this paper was printed."; the bundle does not carry descriptions, so the build leaves it out. The modal draws its own paper: `PaperScreen`'s strip over the status bar would cover "Close" inside a modal, so the build either keeps it out of the modal or gives it the modal's own inset.
9. **The design was checked with a sample** for the lines no Starter Paper gives today: a keyword Section, a trusted source, three sources reporting and a source cap, on the APOD story in that Edition. The sample is in the spike only; the build tests these lines in the words module (Words criterion).
