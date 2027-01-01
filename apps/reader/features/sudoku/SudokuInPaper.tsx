import {
  gameOfDay,
  isSharedWith,
  isSudokuSolved,
  noDigits,
  printedDigit,
  putDigit,
  type Sudoku,
  sudokuAnswers,
  sudokuSize,
  wrongDigits,
} from "@slowpaper/core";
import { SudokuView } from "@slowpaper/ui";
import { useState } from "react";

import { type BackPageStore, backPageStore, type FilledGame, useBackPage } from "../back-page/BackPageStore";
import { type Stock, useStock } from "../back-page/Stock";
import { firstSudokuDate, sudokus } from "./Sudokus";
import {
  answersShownLine,
  checkedLine,
  checkLabel,
  deleteLabel,
  hideAnswersLabel,
  howToBegin,
  showAnswersLabel,
  solvedLine,
  squareLabel,
  sudokuRule,
  sudokuTitle,
} from "./SudokuWords";

type SudokuInPaperProps = {
  date: string;
  width: number;
  /** The reader's digits; tests pass their own. */
  store?: BackPageStore;
  /** The sudokus to choose from; tests pass their own. */
  stock?: Stock<readonly Sudoku[]>;
};

/** The sudoku of this paper's date, with the digits the reader put in it. */
export function SudokuInPaper({
  date,
  width,
  store = backPageStore,
  stock = sudokus,
}: SudokuInPaperProps): React.JSX.Element | null {
  const all = useStock(stock);
  return all === null ? null : (
    <PlayedSudoku key={date} date={date} sudoku={gameOfDay(date, all, firstSudokuDate)} width={width} store={store} />
  );
}

type PlayedSudokuProps = { date: string; sudoku: Sudoku; width: number; store: BackPageStore };

function PlayedSudoku({ date, sudoku, width, store }: PlayedSudokuProps): React.JSX.Element {
  const kept = useBackPage(store).filled.sudoku;
  const [chosen, setChosen] = useState<number | null>(null);
  /** The digits that checking marked, until the reader changes them. Null before the first check. */
  const [marked, setMarked] = useState<number[] | null>(null);

  const filled: FilledGame =
    kept?.date === date && kept.letters.length === noDigits.length
      ? kept
      : { date, letters: noDigits, showsAnswers: false };
  const { letters: digits, showsAnswers } = filled;
  const solved = isSudokuSolved(sudoku, digits);

  const put = (square: number, digit: string | null): void => {
    const next = putDigit(sudoku, digits, square, digit);
    store.fill("sudoku", { ...filled, letters: next });
    setMarked((squares) => {
      const still = squares?.filter((at) => at !== square) ?? [];
      return still.length === 0 ? null : still;
    });
    if (isSudokuSolved(sudoku, next)) {
      setChosen(null);
    }
  };
  const showAnswers = (shows: boolean): void => {
    store.fill("sudoku", { ...filled, showsAnswers: shows });
    setMarked(null);
    setChosen(null);
  };

  const shown = showsAnswers ? sudokuAnswers(sudoku) : digits;
  const squares = [...shown].map((own, square) => {
    const printed = printedDigit(sudoku, square);
    const digit = printed ?? own;
    const isPrinted = printed !== null;
    const isWrong = marked?.includes(square) ?? false;
    return {
      digit,
      isPrinted,
      isCurrent: chosen === square,
      isShared: chosen !== null && isSharedWith(chosen, square),
      isWrong,
      accessibilityLabel: squareLabel({
        row: Math.floor(square / sudokuSize) + 1,
        column: (square % sudokuSize) + 1,
        digit,
        isPrinted,
        isWrong,
      }),
    };
  });

  let current: string | null = chosen === null ? howToBegin : null;
  if (showsAnswers) {
    current = answersShownLine;
  } else if (solved) {
    current = solvedLine;
  }
  const check = { label: checkLabel, onPress: () => setMarked(wrongDigits(sudoku, digits)) };
  const show = { label: showAnswersLabel, onPress: () => showAnswers(true) };
  const hide = { label: hideAnswersLabel, onPress: () => showAnswers(false) };
  const begun = digits !== noDigits;

  return (
    <SudokuView
      width={width}
      title={sudokuTitle}
      note={sudokuRule}
      squares={squares}
      current={current}
      checked={marked === null ? null : checkedLine(marked.length)}
      keys={
        chosen === null
          ? null
          : { deleteLabel, onKey: (digit) => put(chosen, digit), onDelete: () => put(chosen, null) }
      }
      actions={showsAnswers ? [hide] : solved ? [] : begun ? [check, show] : [show]}
      onSquare={(square) => {
        if (!showsAnswers && printedDigit(sudoku, square) === null) {
          setChosen(square);
        }
      }}
    />
  );
}
