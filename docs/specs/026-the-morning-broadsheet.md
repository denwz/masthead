# 026 — The morning broadsheet

Status: Ready
Milestone: before the beta
Design: Deniz chose this look on 31 Dec 2026 from five complete versions of the app, "clean minimalistic design with a very good reading experience and structure" (decision 1). The page to click through shows publishers' pictures, so it stays out of this public repository.

## Why

Today's look felt "a bit bland and dull" to Deniz, and the blackletter S made people read "Glowpaper" (J2). That others feel this is **a guess**: ask the beta readers. The life comes from headlines, hierarchy and pictures, never from decoration.

## What to build

**Step 1: colour, type and nameplate.** Token names stay, so other work on the screens isn't disturbed.

| | Day | Night | | Type (points) | Size / line |
| --- | --- | --- | --- | --- | --- |
| paper | `#EFEEE8` | `#131312` | | Nameplate | fills the width, 30 to 80 |
| ink | `#141413` | `#EBE8DF` | | Front Page's main headline | 48 / 48 |
| muted | `#55544E` | `#A9A69B` | | Section's main headline | 32 / 33 |
| rule | `#B5B3AA` | `#45433D` | | Headline in a column | 24 / 25 |
| accent: what you can tap | `#7A1C2A` | `#EBA0AA` | | Text in a column | 15 / 20 |
| picture box | `#E4E2D9` | `#201F1D` | | A whole story | 19 / 29 |
| second tone of drawings | `#C9C5B6` | `#5C594F` | | Labels and dates | 14 |

1. **Two families.** Libre Caslon Condensed, bold, for the nameplate and every headline; STIX Two Text for the rest. Both are open (OFL) and have every Turkish, Polish, Czech and Romanian letter, so one face sets every Paper's name. The app loads four font files instead of nine, 0.3 MB less.
2. **Lines give the structure.** A thin ink line under the nameplate; a double ink line under the date and above each Section and the end; hairlines between columns and stories. Corners are square. The light grain stays.

**Step 2: the pages,** after the open work on them (specs 021 to 024) is in.

3. **Columns by width.** Two on an iPhone, three from 600 points, and on a tablet on its side or a computer also a side column for Your day and Parked. Pictures in columns are 4:3. A whole story is never wider than 660 points.
4. **No small drawings** beside Sections or the opening line. One stays, at the paper's end.
5. **A computer** gets a visible outline on what has the keyboard's focus, an underline under the pointer, Escape to leave a story, and Page Down.

## Acceptance criteria

- [ ] **Readable.** Every text tone has at least 4.5:1 contrast on the paper and on the grain's darkest and lightest specks, day and night.
- [ ] **Largest text.** Columns become one as soon as a column is narrower than 144 points times the text size. The main headline grows 1.2 times at most, a whole story without limit. Nothing is cut.
- [ ] **Long words.** Given Dutch, German and Turkish words of up to 33 letters, then such a story takes the full width; only if that isn't enough is its headline set smaller, and only then does the word break.
- [ ] **Whole letters.** Tight lines cut no accent, dot or tail off, on the simulator: "Ağaç gölgesi", "Å", "İ", "Ş".
- [ ] **As fast.** `pnpm budget` passes, and the first story comes no later than before.

## States

Loading, empty, error and offline keep their words. VoiceOver order doesn't change.

## What it changes elsewhere

It replaces the palette, blackletter, headline weights and most drawings of spec 016 (items 1, 5, 9 and 12, decisions 7 and 8). The columns, whole sentences and order of 016 and 019 stay. docs/04 changes with the code. The launch colour in `app.json` and the website's fonts and colours follow. No tenet changes: tenet 6 already asks for this.

## Out of scope

A cover per day; the app icon, which Deniz chooses separately; a choice of looks for the reader.

## Tenet check

- Engagement used for selection? No. Notification, badge or infinite surface? No.
- Delays the first story? No: fewer fonts to load. Bigger headlines make the page longer; it still ends.
- Performance risk? No new kind of view.

## Decisions

1. 31 Dec 2026, Deniz: this look, on phone, tablet and in the browser on a computer.
2. 31 Dec 2026, Claude: the sizes in points, the four font files, and doing the pages after the open pull requests.
