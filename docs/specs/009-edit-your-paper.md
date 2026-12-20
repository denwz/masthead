# 009 — Edit your paper

Status: Draft
Milestone: M2
Design: needed. A design round before the build, as for specs 004, 006, 007 and 008: the editor's screens, every state, in light and dark, at default and largest text.

## Why
Tenet 1 is "The reader is the editor". Today every reader reads a Starter Paper they cannot change. J3 ("Be the editor", docs/02-product-spec.md §2) asks for the reader's own Sections, sources, trust and rules, and M2 lists them as its outcome (§9). Spec 008 explains why each story is in the paper. This spec lets the reader change those reasons, and it gives "Why is this here?" the "one tap to adjust" that spec 008 left out (008, decision 4).

## User stories
- As a reader, I want to start my own paper from the Starter Paper I read, so that I begin from something that works rather than a blank page.
- As a reader, I want to add, rename, reorder and remove Sections and set how many stories each holds, so that the paper has the shape I want.
- As a reader, I want to choose which sources feed each Section and how much I trust each one, so that the stories come from where I choose.
- As a reader, I want to mute a source or a word, and have a Section look for words I choose, so that I stop seeing what I don't want and find what I do.
- As a reader, I want "Why is this here?" to take me to the rule behind a line, so that I can change it where I see it.
- As a reader, I want my paper's rules to stay on my phone, so that nobody else learns what I read about.

## What to build
1. **Your paper starts as a copy.** At the end of the Edition, under "Read another paper", a second quiet link: "Edit this paper". The first edit makes the reader's own Paper, a copy of the Starter Paper being read: its Sections, budgets and sources, all trust "normal". It is named "<Starter Paper name>, yours" until the reader renames it. The Starter Paper stays on the shelf, unchanged.
2. **The editor** (screens from the design round). It edits, for the reader's own Paper:
   - the name;
   - Sections: add, rename, reorder, remove, and a budget from 1 to 10 stories;
   - each Section's sources, chosen from the reviewed catalogue (spec 002), and each source's trust: trusted, normal or occasional;
   - rules: mute a source, leave out stories with a word, and words a Section looks for (`Rule` in packages/core: `mute_source`, `exclude_keyword`, `section_keyword`).

   Every change is saved at once, and shows in the next Edition (item 4). Nothing asks to confirm except removing a Section that has sources.
3. **Rules stay on the phone.** The reader's Paper is kept in the app's Documents, in its own backups, like the chosen Paper (spec 007, item 5). It is never sent to us. There is no account in this spec.
4. **The phone prints the reader's Paper** (open question 1). Each delivery run also publishes the day's **story pool**: every Story clustered from the catalogue's active sources in the Edition window, with its Articles, at `papers/pool/latest.json` and its dated path. The app fetches the pool as it fetches an Edition today (spec 005), and assembles the reader's Paper with `assembleEdition` from packages/core, which already does no I/O. The Edition it prints is a normal bundle, carrying its rules and reasons (spec 008), saved like any other.
5. **"Why is this here?" adjusts.** For the reader's own Paper, each line of the explanation links to what made it: the Section line to the Section, the trust line to the source's trust, the source-cap line to the Section's sources. Starter Papers keep spec 008's read-only explanation.
6. **Delivery time.** The reader's Paper prints when the pool for its date arrives, at or after 06:30 in Europe/London, as Starter Papers do. A time of the reader's choosing waits for a later spec.
7. **Nothing is counted.** The editor records, logs and sends nothing about what the reader changes (tenet 9).

## Acceptance criteria
- [ ] **Copy.** Given a reader of The Morning Brief, when they tap "Edit this paper", then their own Paper has The Morning Brief's Sections, budgets and sources, all "normal", and the shelf still shows The Morning Brief unchanged.
- [ ] **Edits print.** Given an edited Paper (a Section added, a source moved, a source trusted, a word muted), when the next Edition is printed on the phone, then it follows every edit, and each story's "Why is this here?" names the edited rule.
- [ ] **Same result as the server.** Given the same Paper definition and the same story pool, then the phone's Edition equals what `assembleEdition` gives in `packages/core`'s tests (one function, one result).
- [ ] **Private.** Given any edit, then no request leaves the phone except the pool and image fetches that happen without edits. Checked in review and by a test of the network calls.
- [ ] **Fast.** Given a pool of a normal day, then printing the reader's Paper on an iPhone takes under 100 ms after the pool is read. The figure goes in the PR.
- [ ] **Offline.** Given no network and a saved pool for today, then the reader's Paper prints from it. Given no saved pool, then spec 004's "hasn't arrived" state shows.
- [ ] **Adjust from Why.** Given a story in the reader's own Paper, when a line of "Why is this here?" is tapped, then the editor opens at the rule behind it.
- [ ] **Accessibility.** VoiceOver reaches and operates every control; reordering Sections works without dragging. At the largest text, nothing is clipped.
- [ ] **E2E.** A Maestro flow copies the fixture Paper, renames a Section, mutes a source, and finds the change in the printed Edition and in "Why is this here?".
- [ ] **Checks.** `pnpm check` passes; packages/core keeps 100% branch coverage.

## States
- **Loading:** the editor reads the Paper from the phone, with nothing shown until it has (under 100 ms). Printing waits for the pool, as an Edition waits today.
- **Empty:** a Paper with no Sections, or a Section with no sources, says so in place, with the way to add one.
- **Error:** a Paper file that cannot be read is kept aside, the reader is told, and the Starter Paper it came from opens.
- **Offline:** editing works offline; printing uses the saved pool (item 4).
- **Largest Dynamic Type, Dark, VoiceOver order:** from the design round.

## Out of scope
- Sources outside the reviewed catalogue: pasting a URL and OPML import and export. They need licence checks and ingest per reader, and get their own spec (open question 2).
- Accounts and sync across devices (docs/02-product-spec.md §6).
- More than one Paper of the reader's own, and any paid tier (M5).
- A delivery time or edition length of the reader's choosing.
- Perspective balance (§4, step 6).

## Tenet check
- **Does anything here use engagement for selection?** No. The reader's own settings, the articles and time are the only inputs, as in spec 003. The editor records nothing (item 7).
- **Does it add a notification, badge or infinite surface?** No. The editor ends with the Paper's Sections; nothing nudges the reader to edit.
- **Does it delay the first story?** No. First launch still opens on Pick your paper. The reader's Paper prints from a pool fetched like an Edition.
- **Performance risk?** The pool is larger than one Edition (estimate: a few hundred Stories, about 200–400 KB of JSON, smaller compressed). Assembly is about 4 ms an Edition on an M2 Mac (packages/core bench), so under 100 ms on a phone is expected and measured (Fast criterion).
- **Private by design (tenet 9).** The reader's rules never leave the phone (item 3). This is the main reason to print on the phone.
- **Respect the publisher (tenet 8).** Only catalogue sources, already licence-reviewed (spec 002), as today.

## Open questions
1. **Where is the reader's Paper printed?** Recommended: on the phone, from a daily story pool (item 4). The rules stay private with no account, and packages/core already runs anywhere. The alternative is the server building each reader's Paper, which needs an account or device id, stores every reader's rules, and grows with readers.
2. **Own sources now or next?** Recommended: next, in spec 010 ("Add your own sources": paste a URL, OPML import and export). The market research suggests fetching such feeds on the phone, which keeps the public bucket to licence-cleared sources only. This spec stays with the reviewed catalogue.
3. **How does editing start?** Recommended: as a copy of the Starter Paper being read (item 1). The alternative is a blank Paper, which is slower to a good first Edition.
4. **Free-tier limits now?** Recommended: none until the paid tier (M5). The planned free limit of about 15 sources (docs/02-product-spec.md §6) belongs with the pricing decision, not with the editor.
