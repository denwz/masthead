# 023 — The back page

Status: Steps A and B are built: the Saturday crossword, Did you know with the first 50 facts, the choice by subject, the list of withdrawn facts, and a daily sudoku. Step C is built too: the codeword and the word search. Next: the first facts for the nine subjects, and facts by country.
Milestone: before the first public beta
Design: a private page with samples to play, in English, Dutch and Turkish. The look follows the one Deniz chooses for the whole app.

This replaces step 5 of spec 021, which was one sudoku.

## Why

A printed paper ended with something to do and something to tell at the table. Ours ends with the last story (J2).

**Who has it, and how we know:** Deniz, 31 Dec 2026, asked for games "traditionally on papers like crossword etc. for the reader to choose from", and for an interesting fact, new every day and linked to the reader's interests and place. In the UK 46% of adults did a crossword in a year, 41% a word search and 37% a sudoku ([Ipsos for Aviva, 2022](https://www.aviva.com/newsroom/news-releases/2022/12/a-nation-of-puzzlers-63-percent-of-uk-adults-do-puzzles-at-least-once-a-week/)). **That it brings readers back is a guess.** The cheapest check is the page with samples, then asking the beta readers. We don't measure it in the app.

## What to build

**1. Did you know.** The last thing in the paper: a title, two or three sentences (240 characters at most), the source with its link, and why it's here: "Because Nature is in your paper". A Section that the reader gave another name doesn't count, because it may be about something else by now.
- **Choosing.** The subjects of the Sections in the reader's paper and the facts for everybody take turns; countries join when a paper can have them. A fact that belongs to today's date goes first. One that was never printed on this phone goes before one that was, and then the one from longest ago, so none comes back until all that fit the reader have been printed, also when facts are added. A paper that is opened again keeps its fact, and a second paper of the same day gets the same one if it fits. The phone keeps the last date of each fact and the last fact of each paper.
- **Private.** Every phone has the whole collection and chooses by itself, so our server never learns subjects or places.
- **Stock for a year:** 370 for everybody, 60 for each of the 27 subjects, 30 for each of the first 20 countries: 2,590. The subjects are a proposal that Deniz hasn't confirmed: each one added is 60 more facts. So a reader who chose nothing also has a new one every day. The nine subjects a new reader can choose (spec 021, step 6) come first. A paper without any of them gets general and dated facts, and the line says "For everybody, today".
- **True.** Each fact is written from an opened source, in our own words. A second check, by someone or a Claude that didn't write it, looks up every claim in that source. What the source doesn't say goes out. No health advice, no living private people, nothing cruel. Deniz reads the first 50 before any are printed, and a sample of the later ones.
- **Said openly.** Under each fact: "Written by Claude, an AI, from this page:" and the link. One switch under Edit takes the facts out (docs/02 §5).
- **When one is wrong:** "Something wrong?" opens an email. A short list of withdrawn facts, the same for every phone, comes with the paper (`withdrawnFacts` in packages/core): add the fact's id there, and the next paper on every phone is without it.

**2. Games, picked under Edit.** The crossword, on Saturdays, and the sudoku are on from the start; the codeword and the word search wait until the reader picks them. A paper prints the games its reader picked, before Did you know, so nobody gets more than two without asking.

| Game | Where a year comes from | When |
|---|---|---|
| Small crossword, on Saturdays | A script for the grid. Every clue is written and read: about 520 per language a year. The first batch is eight crosswords, 80 clues. Deniz reads a sample of the later ones | First |
| Sudoku, every day | A script made 365, 30 KB. Each has one answer and needs no guessing; after a year they begin again | Second |
| Codeword, every day: a crossword without clues, each number is a letter | A script made 365 in English, 38 KB, from words that were read one by one. Each has one answer among 53,000 words, two letters are printed, and no word of five letters or more comes back within 60 days | Third |
| Word search, every day | The phone makes it from the words in the paper's own headlines, so each paper has another: six to eight words in 81 letters, across, down or diagonally, never backwards | Third |
| Chess problem, mate in two | [Lichess](https://github.com/lichess-org/database/blob/master/web/index.html.tpl), free for any use (CC0) | If beta readers ask |

In the word search the reader taps the first letter of a word, then its last; what was found is shaded and struck through in the list. In the others: tap a square, then a letter on our own keys. "Check" strikes through what's wrong. "Show the answers" gives up, and "Back to my letters" takes that back. The crossword says that its clues are written by Claude, an AI, and the switch under Edit takes it out (docs/02 §5). What was filled in stays on the phone until the next game of that kind: a crossword from Saturday until Saturday. The answers of the last one stand under the new one.

**Look and feel:** a page to linger on, large squares, nothing that moves or hurries. The fact is set large, like a quote.

## Order

A. The Saturday crossword, and beside it Did you know with the first 50 facts, each in its own pull request. B. Sudoku, and the choice of games. C. Codeword and word search. All the facts are written and checked meanwhile. Other languages follow the app's own. No step needs money, an account, a database change or a news source.

## Acceptance criteria

- [x] Given a paper dated on a Saturday, then it prints that week's crossword, and papers of other days don't. Given no crossword left, then none is printed.
- [x] Given the crosswords, then a test proves that every word has its own clue, no clue holds an answer of its crossword, and no answer comes back within 13 weeks. Every answer is on our cleaned word list, checked by a script when a batch is made: the list was chosen with word counts that we may use but not pass on, so it isn't in this repository.
- [x] Given letters filled in, then they are still there after the app was closed, until the next crossword. Given the switch under Edit turned off, then no paper prints one.
- [ ] Given any choice of subjects and countries, then 366 days in a row bring no fact twice, and each shows its source and its reason.
- [x] Given a withdrawn fact, then the phone doesn't print it again once it has a newer paper.
- [ ] Given any choice, then our server gets the same requests as without it, checked by a test.
- [x] Given the year's sudokus, then a test proves that each has one answer, which certain steps alone lead to.
- [x] Given the year's codewords, then a test proves that each has one answer among all the words of the year. The script that made them checked it among 53,000 words; that list isn't in this repository.
- [x] Given the words the paper hides, then each is on our own list of words picked by hand, about 5,200 in English (43 KB with the other lists), with hardly any names and nothing rude or grim. A second list says what may not stand in the squares by chance, in any direction, and a headline with a word of the third, such as "killed", gives no words at all. A feed in a language without such a list, or one that doesn't say its language, gives no words. A paper with fewer than six good headline words prints no word search.
- [x] Given a paper that is opened again, then it has the same word search, with what the reader found. Given one that is printed again the same day, then its word search begins anew.
- [x] Given a 375 x 667 screen, then every square is at least 32 points wide and every key 44 high.
- [ ] The first story comes as fast as before, every tap answers within 100 ms, and `pnpm budget` passes: the crosswords are part of the code (about 4 KB), and the larger stock ships as files beside it: the sudokus (30 KB a year), the facts (20 KB now, about 1 MB for a year), the codewords (38 KB a year), and the words that a word search may hide (43 KB).

## States

Loading: the page prints with the paper. Empty: all switched off, no back page. Error: a file that can't be read leaves its piece out. Offline: everything works. Largest text: squares keep their size, clues and facts grow. Dark: the night palette. VoiceOver: name, row and column, number, letter; the word search lists its words, and says which were found. Tablets: two games side by side.

## Out of scope

Timers, scores, streaks, levels, playing against others, a game archive, a news quiz (new work every day), horoscopes, poems and cartoons (new ones cost money, old ones are mostly English), "this day in history" as a piece of its own (a third of Wikipedia's list for 1 January is war or death; the pleasant ones go into Did you know).

## Tenet check

- Engagement used for selection? No. The reader's subjects and countries choose, and the fact says so. What was printed is kept on the phone only to avoid repeats.
- Notification, badge or infinite surface? No. One fact and two games at most, and no "next".
- Delays the first story? No, it's the last page.
- Performance risk? Little: the files are read when the end of the paper comes near.

## Decisions

- **Deniz, 31 Dec 2026, on a card: "Crossword first".** The card said that it takes the most work: 520 clues per language for one a week, all to be written and read.
- **Deniz, 1 Jan 2027:** the first 80 clues and 50 facts go in, and later ones may go in with only a sample read by Deniz.
- Deniz, 1 Jan 2027: the sudoku is on from the start.
- Ours, for Deniz to change: the codeword and the word search are off until the reader picks them, and a paper prints every game its reader picked. It was two at most, but then "Print a sudoku every day" wouldn't be true on a Saturday for someone who picked all three.
- Ours, for Deniz to change: the word search hides only words from a list we picked. The plan was to leave out words from a list of rude and grim ones, but news headlines bring new grim words every day, and a name in a game can hurt too.
- Ours, for Deniz to change: a second Claude checks every later fact against its source page, and every clue against its answer. The fact is built alongside, English comes first, and the crossword is on until the reader takes it out.

**Open, for Deniz:** who reads the Dutch and Turkish before readers see it.
