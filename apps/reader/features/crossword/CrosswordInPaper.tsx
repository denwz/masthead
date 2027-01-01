import {
  type Crossword,
  type CrosswordCursor,
  crosswordOn,
  crosswordWords,
  deleteLetter,
  isSolved,
  isWordSquare,
  noLetters,
  tapSquare,
  typeLetter,
  wordAt,
  wrongSquares,
} from "@slowpaper/core";
import { CrosswordView } from "@slowpaper/ui";
import { useMemo, useState } from "react";

import { crosswords, firstCrosswordDate } from "./Crosswords";
import { type CrosswordStore, crosswordStore, type FilledCrossword, useCrossword } from "./CrosswordStore";
import {
  answersBeforeTitle,
  answersLine,
  answersShownLine,
  checkedLine,
  checkLabel,
  clueLine,
  crosswordTitle,
  currentClueLine,
  deleteLabel,
  directionTitle,
  hideAnswersLabel,
  howToBegin,
  showAnswersLabel,
  solvedLine,
  squareLabel,
  writtenByLine,
} from "./CrosswordWords";

/** Whether the paper of this date has a crossword for a reader who wants one. */
export function hasCrossword(date: string, isOn: boolean): boolean {
  return isOn && crosswordOn(date, crosswords, firstCrosswordDate) !== null;
}

function answersBeforeOf(before: Crossword | null): { title: string; lines: string[] } | null {
  if (before === null) {
    return null;
  }
  const words = crosswordWords(before);
  return { title: answersBeforeTitle, lines: [answersLine("across", words), answersLine("down", words)] };
}

/** The crossword of this paper's date, with the letters the reader put in it. */
export function CrosswordInPaper({
  date,
  width,
  store = crosswordStore,
}: {
  date: string;
  width: number;
  /** The reader's letters; tests pass their own. */
  store?: CrosswordStore;
}): React.JSX.Element | null {
  const printed = useMemo(() => crosswordOn(date, crosswords, firstCrosswordDate), [date]);
  return printed === null ? null : (
    <PlayedCrossword
      key={date}
      date={date}
      width={width}
      crossword={printed.crossword}
      before={printed.before}
      store={store}
    />
  );
}

function PlayedCrossword({
  date,
  width,
  crossword,
  before,
  store,
}: {
  date: string;
  width: number;
  crossword: Crossword;
  before: Crossword | null;
  store: CrosswordStore;
}): React.JSX.Element {
  const words = useMemo(() => crosswordWords(crossword), [crossword]);
  const { filled: kept } = useCrossword(store);
  const [cursor, setCursor] = useState<CrosswordCursor | null>(null);
  /** The letters that checking marked, until the reader changes them. Null before the first check. */
  const [marked, setMarked] = useState<number[] | null>(null);

  const answers = crossword.rows.join("");
  const filled: FilledCrossword =
    kept?.date === date && kept.letters.length === answers.length
      ? kept
      : { date, letters: noLetters(crossword), showsAnswers: false };
  const { letters, showsAnswers } = filled;
  const solved = isSolved(crossword, letters);
  const word = cursor === null ? null : wordAt(words, cursor);

  const fill = (next: { letters: string; cursor: CrosswordCursor }): void => {
    store.fill({ ...filled, letters: next.letters });
    setMarked((squares) => {
      const still = squares?.filter((square) => next.letters[square] === letters[square]) ?? [];
      return still.length === 0 ? null : still;
    });
    setCursor(isSolved(crossword, next.letters) ? null : next.cursor);
  };
  const showAnswers = (shows: boolean): void => {
    store.fill({ ...filled, showsAnswers: shows });
    setMarked(null);
    setCursor(null);
  };

  const columns = crossword.rows[0]?.length ?? 0;
  const squares = [...letters].map((own, square) => {
    if (!isWordSquare(crossword, square)) {
      return null;
    }
    const letter = showsAnswers ? (answers[square] as string) : own;
    const number = words.find((one) => one.squares[0] === square)?.number ?? null;
    const isWrong = marked?.includes(square) ?? false;
    return {
      letter,
      number,
      isWrong,
      isCurrent: cursor?.square === square,
      isInWord: word?.squares.includes(square) ?? false,
      accessibilityLabel: squareLabel({
        row: Math.floor(square / columns) + 1,
        column: (square % columns) + 1,
        number,
        letter,
        isWrong,
      }),
    };
  });

  const goTo = (key: string): void => {
    const next = words.find((one) => one.answer === key);
    if (next !== undefined && !showsAnswers) {
      const square = next.squares.find((at) => letters[at] === " ") ?? (next.squares[0] as number);
      setCursor({ square, direction: next.direction });
    }
  };

  let current = howToBegin;
  if (showsAnswers) {
    current = answersShownLine;
  } else if (solved) {
    current = solvedLine;
  } else if (word !== null) {
    current = currentClueLine(word);
  }
  const check = { label: checkLabel, onPress: () => setMarked(wrongSquares(crossword, letters)) };
  const show = { label: showAnswersLabel, onPress: () => showAnswers(true) };
  const hide = { label: hideAnswersLabel, onPress: () => showAnswers(false) };
  const begun = letters !== noLetters(crossword);

  return (
    <CrosswordView
      width={width}
      title={crosswordTitle}
      note={writtenByLine}
      columns={columns}
      squares={squares}
      current={current}
      checked={marked === null ? null : checkedLine(marked.length)}
      keys={
        cursor === null
          ? null
          : {
              deleteLabel,
              onLetter: (letter) => fill(typeLetter(words, letters, cursor, letter)),
              onDelete: () => fill(deleteLetter(words, letters, cursor)),
            }
      }
      actions={showsAnswers ? [hide] : solved ? [] : begun ? [check, show] : [show]}
      clues={(["across", "down"] as const).map((direction) => ({
        title: directionTitle[direction],
        clues: words
          .filter((one) => one.direction === direction)
          .map((one) => ({ key: one.answer, text: clueLine(one), isCurrent: one === word })),
      }))}
      answersBefore={answersBeforeOf(before)}
      onSquare={(square) => {
        if (!showsAnswers) {
          setCursor(tapSquare(words, cursor, square));
        }
      }}
      onClue={goTo}
    />
  );
}
