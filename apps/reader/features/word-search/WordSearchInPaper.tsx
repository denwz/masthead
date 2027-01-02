import {
  type EditionBundle,
  headlineWords,
  paperDay,
  wordBetween,
  type WordSearch,
  type WordSearchLists,
  wordSearchOf,
  wordSearchSize,
} from "@slowpaper/core";
import { WordSearchView } from "@slowpaper/ui";
import { useMemo, useState } from "react";

import { type BackPageStore, backPageStore, type FoundWords, useBackPage } from "../back-page/BackPageStore";
import { type Stock, useStock } from "../back-page/Stock";
import { answersShownLine, showAnswersLabel } from "../crossword/CrosswordWords";
import { headlineWordLists } from "./HeadlineWords";
import {
  allFoundLine,
  hideWordsLabel,
  howToFind,
  letterLabel,
  wordLabel,
  wordSearchRule,
  wordSearchTitle,
} from "./WordSearchWords";

type WordSearchInPaperProps = {
  bundle: Pick<EditionBundle, "date" | "printedOn" | "paper" | "edition">;
  width: number;
  /** What the reader found; tests pass their own. */
  store?: BackPageStore;
  /** The words it may hide; tests pass their own. */
  stock?: Stock<WordSearchLists>;
};

/** The word search made from this paper's headlines. A paper with too few good words for one prints none. */
export function WordSearchInPaper({
  bundle,
  width,
  store = backPageStore,
  stock = headlineWordLists,
}: WordSearchInPaperProps): React.JSX.Element | null {
  const lists = useStock(stock);
  const date = paperDay(bundle);
  const paperId = bundle.paper.id;
  const search = useMemo(
    () =>
      lists === null
        ? null
        : wordSearchOf(headlineWords(bundle, lists.canHide), `${date} ${paperId}`, lists.neverByChance),
    [lists, bundle, date, paperId],
  );
  return search === null ? null : (
    <PlayedWordSearch
      key={`${date} ${paperId}`}
      date={date}
      paperId={paperId}
      search={search}
      width={width}
      store={store}
    />
  );
}

type PlayedWordSearchProps = {
  date: string;
  paperId: string;
  search: WordSearch;
  width: number;
  store: BackPageStore;
};

function PlayedWordSearch({ date, paperId, search, width, store }: PlayedWordSearchProps): React.JSX.Element {
  const kept = useBackPage(store).foundInPaper[paperId];
  /** The square tapped first: one end of a word. */
  const [chosen, setChosen] = useState<number | null>(null);

  const found: FoundWords = kept?.date === date ? kept : { date, words: [], showsAnswers: false };
  const isFound = (word: string): boolean => found.words.includes(word);
  const marked = new Set(
    search.words.flatMap(({ word, squares }) => (found.showsAnswers || isFound(word) ? squares : [])),
  );
  const allFound = search.words.every(({ word }) => isFound(word));

  const tap = (square: number): void => {
    if (found.showsAnswers) {
      return;
    }
    const word = chosen === null ? null : wordBetween(search, chosen, square);
    if (word === null) {
      setChosen(chosen === square ? null : square);
      return;
    }
    setChosen(null);
    if (!isFound(word)) {
      store.keepFound(paperId, { ...found, words: [...found.words, word] });
    }
  };
  const showAnswers = (showsAnswers: boolean): void => {
    store.keepFound(paperId, { ...found, showsAnswers });
    setChosen(null);
  };

  let current: string | null = found.words.length === 0 ? howToFind : null;
  if (found.showsAnswers) {
    current = answersShownLine;
  } else if (allFound) {
    current = allFoundLine;
  }
  const show = { label: showAnswersLabel, onPress: () => showAnswers(true) };
  const hide = { label: hideWordsLabel, onPress: () => showAnswers(false) };

  return (
    <WordSearchView
      width={width}
      title={wordSearchTitle}
      note={wordSearchRule}
      columns={wordSearchSize}
      squares={[...search.letters].map((letter, square) => ({
        letter,
        number: null,
        isWrong: false,
        isCurrent: chosen === square,
        isInWord: marked.has(square),
        accessibilityLabel: letterLabel({
          row: Math.floor(square / wordSearchSize) + 1,
          column: (square % wordSearchSize) + 1,
          letter,
          isFound: marked.has(square),
        }),
      }))}
      words={search.words.map(({ word }) => ({
        word,
        isFound: isFound(word),
        accessibilityLabel: wordLabel(word, isFound(word)),
      }))}
      current={current}
      action={found.showsAnswers ? hide : allFound ? null : show}
      onSquare={tap}
    />
  );
}
