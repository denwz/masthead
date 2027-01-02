import {
  type Codeword,
  codewordAnswers,
  codewordNumbers,
  codewordSize,
  gameOfDay,
  isCodewordSolved,
  isPrintedNumber,
  printedLetters,
  putLetter,
  wrongNumbers,
} from "@slowpaper/core";
import { CodewordView } from "@slowpaper/ui";
import { useMemo, useState } from "react";

import { type BackPageStore, backPageStore, type FilledGame, useBackPage } from "../back-page/BackPageStore";
import { type Stock, useStock } from "../back-page/Stock";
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
} from "../crossword/CrosswordWords";
import { codewords, firstCodewordDate } from "./Codewords";
import { codewordRule, codewordTitle, printedLabel, usedLabel } from "./CodewordWords";

type CodewordInPaperProps = {
  date: string;
  width: number;
  /** The reader's letters; tests pass their own. */
  store?: BackPageStore;
  /** The codewords to choose from; tests pass their own. */
  stock?: Stock<readonly Codeword[]>;
};

/** The codeword of this paper's date, with the letters the reader put in it. */
export function CodewordInPaper({
  date,
  width,
  store = backPageStore,
  stock = codewords,
}: CodewordInPaperProps): React.JSX.Element | null {
  const all = useStock(stock);
  return all === null ? null : (
    <PlayedCodeword
      key={date}
      date={date}
      codeword={gameOfDay(date, all, firstCodewordDate)}
      width={width}
      store={store}
    />
  );
}

type PlayedCodewordProps = { date: string; codeword: Codeword; width: number; store: BackPageStore };

function PlayedCodeword({ date, codeword, width, store }: PlayedCodewordProps): React.JSX.Element {
  const numbers = useMemo(() => codewordNumbers(codeword), [codeword]);
  const kept = useBackPage(store).filled.codeword;
  const [chosen, setChosen] = useState<number | null>(null);
  /** The numbers that checking marked, until the reader changes their letters. Null before the first check. */
  const [marked, setMarked] = useState<number[] | null>(null);

  const begin = printedLetters(codeword);
  const filled: FilledGame =
    kept?.date === date && kept.letters.length === begin.length ? kept : { date, letters: begin, showsAnswers: false };
  const { letters, showsAnswers } = filled;
  const solved = isCodewordSolved(codeword, letters);
  const chosenNumber = chosen === null ? null : (numbers[chosen] as number);

  const put = (number: number, letter: string | null): void => {
    const next = putLetter(codeword, letters, number, letter);
    store.fill("codeword", { ...filled, letters: next });
    setMarked((wrong) => {
      const still = wrong?.filter((one) => next[one - 1] === letters[one - 1]) ?? [];
      return still.length === 0 ? null : still;
    });
    if (isCodewordSolved(codeword, next)) {
      setChosen(null);
    }
  };
  const showAnswers = (shows: boolean): void => {
    store.fill("codeword", { ...filled, showsAnswers: shows });
    setMarked(null);
    setChosen(null);
  };

  const shown = showsAnswers ? codewordAnswers(codeword) : letters;
  const squares = numbers.map((number, square) => {
    if (number === null) {
      return null;
    }
    const letter = shown[number - 1] as string;
    const isWrong = marked?.includes(number) ?? false;
    const label = squareLabel({
      row: Math.floor(square / codewordSize) + 1,
      column: (square % codewordSize) + 1,
      number,
      letter,
      isWrong,
    });
    return {
      letter,
      number,
      isWrong,
      isCurrent: chosen === square,
      isInWord: number === chosenNumber,
      accessibilityLabel: isPrintedNumber(codeword, number) ? `${label}, ${printedLabel}` : label,
    };
  });

  let current: string | null = chosen === null ? howToBegin : null;
  if (showsAnswers) {
    current = answersShownLine;
  } else if (solved) {
    current = solvedLine;
  }
  const check = { label: checkLabel, onPress: () => setMarked(wrongNumbers(codeword, letters)) };
  const show = { label: showAnswersLabel, onPress: () => showAnswers(true) };
  const hide = { label: hideAnswersLabel, onPress: () => showAnswers(false) };
  const begun = letters !== begin;

  return (
    <CodewordView
      width={width}
      title={codewordTitle}
      note={codewordRule}
      columns={codewordSize}
      squares={squares}
      current={current}
      checked={marked === null ? null : checkedLine(marked.length)}
      keys={
        chosenNumber === null
          ? null
          : {
              deleteLabel,
              used: { keys: letters.replaceAll(" ", ""), label: usedLabel },
              onKey: (letter) => put(chosenNumber, letter),
              onDelete: () => put(chosenNumber, null),
            }
      }
      actions={showsAnswers ? [hide] : solved ? [] : begun ? [check, show] : [show]}
      onSquare={(square) => {
        if (!showsAnswers && !isPrintedNumber(codeword, numbers[square] as number)) {
          setChosen(square);
        }
      }}
    />
  );
}
