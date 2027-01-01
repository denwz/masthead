# 026 — The morning broadsheet

Status: Ready
Milestone: before the beta
Design: Deniz chose this look on 31 Dec 2026 from five complete versions of the app, "clean minimalistic design with a very good reading experience and structure" (decision 1). The page to click through shows publishers' pictures, so it stays out of this public repository.

## Why

Today's look felt "a bit bland and dull" to Deniz, and Deniz read the blackletter name as "Glowpaper" (J2). That others feel this is **a guess**: ask the beta readers. The life comes from headlines, hierarchy and pictures, never from decoration.

## What to build

**Step 1: colour, type and nameplate.** Token names stay, so other work on the screens isn't disturbed.

|                          | Day       | Night     |     | Type (points)              | Size / line               |
| ------------------------ | --------- | --------- | --- | -------------------------- | ------------------------- |
| paper                    | `#EFEEE8` | `#131312` |     | Nameplate                  | fills the width, 26 to 80 |
| ink                      | `#141413` | `#EBE8DF` |     | Front Page's main headline | 48 / 52                   |
| muted                    | `#55544E` | `#A9A69B` |     | Section's main headline    | 32 / 34                   |
| rule                     | `#B5B3AA` | `#45433D` |     | Headline in a column       | 24 / 25                   |
| accent: what you can tap | `#7A1C2A` | `#EBA0AA` |     | Text in a column           | 15 / 20                   |
| picture box              | `#E4E2D9` | `#201F1D` |     | A whole story              | 19 / 29                   |
| second tone of drawings  | `#C9C5B6` | `#5C594F` |     | Labels and dates           | 14                        |

1. **Two families.** Libre Caslon Condensed, bold, for the nameplate and every headline; STIX Two Text for the rest. Both are open (OFL) and have every Turkish, Polish, Czech and Romanian letter, so one face sets every Paper's name. The app loads four font files instead of nine, 0.3 MB less.
2. **Lines give the structure.** A thin ink line under the nameplate; a double ink line under the date and above each Section and the end; hairlines between columns and stories. Corners are square. The light grain stays.

**Step 2: the pages,** after the open work on them (specs 021 to 024) is in.

3. **Columns by width.** One or two on an iPhone, as now. Three from 600 points. Four from 1,000, as on a tablet on its side or a computer; the last one, beside the Front Page, holds Your day and up to three pages of Parked, or four without Your day. Under Your day alone stands the last of the five stories; with neither, the news takes all four (decision 4). Pictures in columns are 4:3, and 16:9 on the Front Page of a page this wide. The longest line of text stays 620 points.
4. **No small drawings** beside the nameplate, the opening line or Sections. One stays, at the paper's end.
5. **Focus and pointer.** On a computer, what has the keyboard's focus gets an outline in the accent, and a link an underline under the pointer. The keys themselves are spec 025.

## Acceptance criteria

- [ ] **Readable.** Every text tone has at least 4.5:1 contrast on the paper and on the grain's darkest and lightest specks, day and night.
- [ ] **Largest text.** Columns become one as soon as a column is narrower than 144 points times the text size. The main headline grows 1.2 times at most, a whole story without limit. Nothing is cut.
- [ ] **Long words.** Given Dutch, German and Turkish words of up to 33 letters, then such a story takes the full width; only if that isn't enough is its headline set smaller, and only then does the word break.
- [ ] **Whole letters.** Tight lines cut no accent, dot or tail off, on the simulator: "Ağaç gölgesi", "Å", "İ", "Ş".
- [ ] **First screen, measured again.** All five Front Page headlines on an 11-inch iPad on its side (spec 019), and the first headline's start on the smallest iPhone with seven appointments (spec 021). If the larger type breaks one, the main headline gets smaller, not the rule.
- [ ] **As fast.** `pnpm budget` passes, and the first story comes no later than before.

## States

Loading, empty, error and offline keep their words. VoiceOver order stays, but beside the Front Page of a wide page Your day and Parked are read after its stories.

## What it replaces

- **Spec 016:** items 1, 5, 9 and 12, their decisions 7, 8 and 9 (the last two were Deniz's), and the criteria "Quiet" (every headline is bold now) and "still blackletter" in "Whole names".
- **Spec 019:** the number of columns in item 2, and the drawings in items 6 and 7.
- **Spec 021:** where Your day and Parked stand on a wide page. The phone's page stays as it says.

Everything else in them stays, such as columns that end together and whole sentences. docs/04 changes with the code. The launch colour in `app.json` and the website's fonts and colours follow. No tenet changes: tenet 6 already asks for this.

## Out of scope

A cover per day; the app icon (spec 012, decision 3); a choice of looks for the reader.

## Tenet check

- Engagement used for selection? No. Notification, badge or infinite surface? No.
- Delays the first story? No: fewer fonts to load. Bigger headlines make the page longer; it still ends.
- Performance risk? No new kind of view.

## Decisions

1. 31 Dec 2026, Deniz: this look, on phone, tablet and in the browser on a computer.
2. 31 Dec 2026, Claude: the sizes in points, the four font files, four columns at most, and doing the pages after the open pull requests.
3. 31 Dec 2026, Claude: after the simulator check, the two largest headlines get a little more space between lines (48 / 52 and 32 / 34): the tail of a "g" touched the line under it. A long Paper name shrinks to 26 points before it is cut short, so that "The Technology Ledger of Europe" is whole on an iPhone from 390 points wide.
4. 31 Dec 2026, Claude: details of step 2, from the built page in Chrome with a day's real stories. More than three parked pages under Your day, or four without it, would make their column longer than the news, so they keep a page of their own. Your day alone would leave that column half empty, so the last story stands under it when at least two others stay beside the main one and no word of its headline is wider than the column. Beside the reader's own column the main story is words only, with two lines of summary, or three when its first sentence needs them. The Paper's name is at most 1.65 times as large as on a phone. A Section's main story without a picture is set in three columns instead of four when the stories after it would leave a hole beside it. The opening line speaks of page two only when parked pages are on it.
5. 1 Jan 2027, Claude: how a Front Page of four columns keeps its five headlines on the first screen. Settings tuned to one morning cut a headline off, by estimate, on 43 of 68 real front pages of the last week of December. So the page tries a fixed list of settings and takes the liveliest one in which every headline fits and no column ends more than 120 points above another. Only the first story of a column has its picture, 16:9. If a headline doesn't fit, the main story gets a lower picture, down to 5:2, and a short summary; then the lower-ranked stories lose their pictures, one after another, and before the last of those goes, the summaries do. The main picture always stays, unless the reader's own column is there. The room it counts with follows from the paper's width, not the window's height, so that a paper never changes while a window is resized in height. It was measured for an 11-inch iPad on its side, larger iPads and a computer's window of 1,440 by 900. On smaller tablets on their side, such as an iPad mini, a long headline can still fall below the first screen.
