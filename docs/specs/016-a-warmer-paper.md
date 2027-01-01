# 016 — A warmer paper

Status: Approved (denwz/masthead#100, merged by Deniz 25 Dec 2026). Built, both steps, in #103, #106, #112, #113, #116, #117, #119 and #122 (26 Dec 2026). Open: VoiceOver read aloud and a real iPhone, with the next TestFlight build. Step 3 (decision 9) is being built. Spec 026 replaces its colours, blackletter, headline weights and most drawings.
Milestone: step 1 before the first public beta; step 2 later; step 3 before the beta
Design: Deniz chose the look on 25 Dec 2026 from three drawings of the same 40 stories (decision 1). They show publishers' pictures, so they stay out of this public repository. docs/design/016-a-warmer-paper/ has the test of long words and Turkish letters, with made-up stories.

## Why

The paper feels "very cold, empty and bleak" (J2). Deniz said so on 25 Dec 2026, after testing the app. That others feel it is **a guess**. Cheapest check: show five people today's paper and ask for three words.

Part of it is too few stories, which spec 015 answers. The rest is the design: a greyish paper, Section stories that all look alike, and empty pages. That evening The Morning Brief had 2 stories and said "quiet" ten times. With 40 stories, today's design is 14½ screens long; the chosen one is about 9½.

## What to build

**Step 1: warm and tidy**

1. **Warm paper.** New palettes, day and night: a paper between cream and grey (decision 8) and warm charcoal, brown-black and ivory ink, one green accent, and one amber tone that only drawings use. Every text keeps at least 4.5:1 contrast.
2. **No empty pages.** A Section with nothing to print gets no head, no page number and no line in "In this edition". One sentence above the end names the Sections that got nothing: "Nothing today for Sport or Culture." Front Page stories carry their Section's name, so a Section whose only stories are there isn't lost. This replaces decision 6 of spec 004.
3. **A Section has an order of importance.** The first story is the main one, printed large. The next are smaller, with a small picture beside the text. In a Section of six or more, the last ones, four at most, are headlines "In brief". Rank decides, never the picture (tenet 1).
4. **No holes.** Beside a picture story, a story without a picture prints more of its summary.
5. **Every letter in the nameplate.** The blackletter has no ğ, ş, ı or İ, nor some Polish, Czech and Romanian letters. A Paper name it can't set whole is printed in the headline face, never in two faces.

**Step 2: character**

6. **Columns.** Below its main story, the Front Page and each Section run in columns: two on most iPhones. The number follows from the width the paper has and the text size, never from the device. A column is at least 144 points wide, times the text size, so larger text and very narrow phones get step 1's single column. On paper wider than 500 points, as on a tablet, a column is at least 185 points wide, and there are never more than five. The tablet spec may adjust these two numbers.
7. **Long words.** A headline is never cut or squeezed. A story with a word too long for its column goes across as many columns as the word needs, in its place in the order. On a phone that is the whole page.
8. **A fuller Front Page.** It takes a quarter of the stories, from 5 to 11, at most 3 from one Section and 2 from one source (before: 5, 2 and 1). This changes spec 003 and is settled with spec 015. Up to 20 stories that is 5, as before. It keeps to 2 and 1 while it can, and only a place left over goes to a third story from a Section, and after that to a second from a source. So a source without a story on the page goes before a second one from another, and a small Front Page stays varied (25 Dec 2026, Claude). New before older still goes first (spec 015): a second new story from a source is taken before an older one from another. Since spec 015, item 6, all feeds of one publisher count as one source here, except for places that would stay empty in the reader's own Paper.
9. **Drawings.** One for each Section of the Starter Papers and each subject of spec 018, plus a sun, a moon, a calendar and a cup at the end. They are vectors in the palette's ink and amber. A Section without its own drawing gets a plain ornament. VoiceOver skips them.
10. **An opening line,** under the nameplate: "Good morning. Forty stories today, about seven minutes to look through." The greeting follows the delivery time. The minutes count the words the paper prints. On a day with 5 stories or fewer: "Good morning. Two stories today; most of your sources are quiet."
11. **A daily corner,** at the foot of the Front Page: the moon ("The moon is one day past full.") and the day ("Day 359 of the year. Six to go."). Both are worked out on the phone from the date, without a location. No AI writes any of these lines.

**Step 3: calmer**

12. **Quieter headlines.** Of all stories, only the Front Page's main one keeps a bold headline. The others are set in a medium weight, and a Section's main one a little smaller than before. The names over the Sections stay bold. The lines above a Section, a block of columns and "In brief" get thinner.
13. **Whole sentences.** A summary ends where one of its sentences ends, never with "…". In columns a story starts with the sentences that fit in three lines, or else in seven; in one column, with those that fit in seven. When its first sentence is longer than that, it prints its headline only. A column that ends too high gets more sentences, up to eight lines. Main stories, and one column at large text, print the whole summary. A full stop that may belong to a short form ("Dr.", "U.S.", "3. Oktober") doesn't count as an end, nor does one inside a quotation or a bracket that is still open. The small front pages on the shelf keep their three lines.
14. **Paper grain.** The Edition, a story and the front pages on the shelf get a very light, still grain, by day and by night. The editor and the sheets stay plain. It is two small tiles, repeated. Text keeps at least 4.5:1 on their darkest and lightest specks, and nothing moves.

**Room for tablets.** This spec builds the phone. So that a tablet doesn't mean starting over, `layoutEdition` in packages/core places every story for any number of columns, from estimated heights, so nothing moves after it is drawn. A Section stays one group. A story can span columns, and its headline size follows from the span. Components take the width they are given. The paper's width and the longest reading line become two tokens, and the date and drawings around the nameplate separate slots.

## Acceptance criteria

- [x] **No empty pages.** Given a Paper of five Sections with 2 stories, both on the Front Page, then no empty Section is printed, and Sections that got nothing are named once.
- [ ] **Quiet.** Given a paper with 40 stories, then one story's headline is bold.
- [ ] **Whole sentences.** Given a story whose first sentence fits and whose second doesn't, then the first is printed and no more. Given a first sentence longer than seven lines, then the headline stands alone. No summary in an Edition ends with "…" that its writer didn't put there.
- [ ] **Grain you can read on.** Contrast is tested on the tiles' darkest and lightest specks, for every text tone. Scrolling is as smooth as before, on the simulator and on a real iPhone.
- [ ] **By rank.** Given a Section, then its main story is its first, with or without a picture, and VoiceOver reads the head, the main story, then column by column.
- [x] **Same page every time.** Given the same Edition and options, then `layoutEdition` gives the same rows, tested with 1 to 5 columns, with every story printed once.
- [x] **Whole headlines.** Given made-up Dutch, German and Turkish headlines with words of up to 33 letters, on the narrowest and widest iPhone, then no headline is cut or leaves its column.
- [x] **Whole names.** Given "Işığın Şehri", then the nameplate uses one face. Given "The Morning Brief", then it is still blackletter.
- [x] **Readable.** Contrast is tested for every text tone, day and night. At the largest text a phone shows one column, and nothing is clipped.
- [x] **As fast.** The first story comes no later than before, tap-to-article and scrolling are no slower on the simulator, `pnpm budget` passes, and no package is added.

**How we'll know it worked:** Deniz reads the new paper for a week and no longer finds it cold. Then five beta readers describe it in three words: at least four don't say cold, empty or dull, and none says cluttered. The app counts nothing.

## States

Loading, error, offline and "no stories at all" keep their words, on the new paper. Dark is the night palette. Largest text and VoiceOver order are in the criteria.

## What it changes elsewhere

- The shelf's front pages, the editor, the Article view and "Why is this here?" take the new colours. The shelf keeps its layout.
- The launch screen's colour is in `app.json`, so it gets its own pull request.
- The website uses the same palette, so its next upload changes colour. Deniz sees it first. The app icon stays.
- docs/04-design-direction.md is updated with the code: the palette, the accent and the columns.

## Out of scope

The tablet layout; which sources and how many stories a Section gets (015); reader-added sources (017); the first-run journey (018); translating the app's own words; other alphabets, which show in the iPhone's own font; weather, puzzles and quotes.

## Tenet check

- Engagement used for selection? No. Rank and the reader's rules decide.
- Notification, badge or infinite surface? No. The paper gets shorter.
- Delays the first story? No. The opening line sits above it and needs no request.
- Performance risk? Yes: a block of columns is one large row. Blocks hold at most three stories per column, and we measure before and after.
- Typography first? Under the new wording of tenet 6 (ADR 0009).

## Decisions

1. 25 Dec 2026, Deniz: the look with two columns and small drawings, and loosening the end of tenet 6.
2. 25 Dec 2026, Claude: step 1's page isn't thrown away. It stays the page for one column.
3. 25 Dec 2026, Claude: the moon's drawing is the same every day and the words tell its phase, because a crescent faces the other way in the southern hemisphere.
4. 25 Dec 2026, Claude: details of step 1. Two Front Page stories share a row only when both can end within three lines of each other, by estimate; their summaries are cut to fit, and a story that would leave a hole gets the full width. (Decision 5 replaces this.) A Section's four first stories stay stories, so "In brief" starts at the fifth and never holds a single headline. After the main one they print three lines of summary at most, whole at large text. When the Front Page holds every story, there is no index and no page number.
5. 25 Dec 2026, Claude: details of the columns. The numbers for wide paper were 600 and 195; drawings of the tablet page gave 500 and 185. Each story goes to the column that ends highest, best first. Columns end within three lines of summary of each other, by estimate: the shorter one first prints more of its summaries, up to eight lines, then gets a taller picture. Stories that can't end together get fewer and wider columns where the paper has more than two, and otherwise the full width, the best one first. A story that gets the full width further down keeps a small picture beside its text, as in one column, so it doesn't outshine better stories above it. "In brief" exists only in a single column, because in columns every story is short. A word wider than the whole paper is the one case where a headline is set smaller, but always a little larger than the text under it (spec 004). A word that is too wide even then, on a very narrow phone or at large text, breaks over two lines.
6. 25 Dec 2026, Claude: details of the opening line and the daily corner. The greeting follows the time the Edition arrived, so a new delivery time leaves today's paper as it is: morning until 12:00, afternoon until 18:00, then evening. The minutes count headlines and printed summaries at 200 words a minute. The line is printed only on the paper's own date, because it speaks of today. It doesn't say that most sources are quiet, as item 10 has it: the phone knows which sources are printed, not which ones published, so the words could be untrue. After a trip across timezones the greeting and the moon's day follow the new clock until the next paper, and in timezones half an hour apart a paper that arrives within half an hour after 12:00 or 18:00 can keep the earlier greeting. The moon is told from its nearest phase, on the date it falls where the reader is, and never with "tomorrow", because a paper can be read the day after: "The moon is one day short of full." The phase is worked out with the main terms of a published method and was checked against an astronomy library for 20 years: the day was right but for two phases within minutes of midnight.
7. 25 Dec 2026, Claude: details of the drawings. Each is one vector file in apps/reader/assets/drawings, without colours of its own: the app fills in the ink and the amber of the day or night edition. The sun or, in an evening paper, the moon stands beside the opening line rather than around the nameplate, so the first story stays high on the page. A drawing stands beside its words, and above them from text size 1.5. The drawing follows the Section's name, not its id: a renamed Section gets the ornament, and a reader's own "Sport" the football. The drawings for spec 018's subjects arrive with that spec.
8. 28 Dec 2026, Deniz: the day paper is halfway between the first warm palette and the grey before it, because the cream looked too yellow. The small grey print, the lines and the empty picture boxes move with it; ink, green, amber and the night edition stay.
9. 28 Dec 2026, Deniz: step 3, all of it, chosen from a drawing of the same paper before and after. It replaces the lines of summary in decisions 4 and 5. Pictures keep their own colours: some publishers' licences don't allow a change, so softening a few would leave the page mixed.

## Open questions

1. **Who makes the final drawings?** About 20. Proposal, which merging accepts: Claude draws them, at no cost, and Deniz approves each one at real size before step 2 merges. If they don't pass, step 2 ships without them, or Deniz decides on an illustrator, whose price comes first.
