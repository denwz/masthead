import { type EditionBundle, type Fact, factOn, paperDay, subjects } from "@slowpaper/core";
import { DidYouKnowView, usePalette } from "@slowpaper/ui";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Linking } from "react-native";

import { pageFailed } from "../about/AboutWords";
import { showPublisherPage } from "../article/PublisherPage";
import { type BackPageStore, backPageStore } from "../back-page/BackPageStore";
import { type Stock, useStock } from "../back-page/Stock";
import { didYouKnow, noMailApp, reasonLine, reportUrl, somethingWrong, writtenByLine } from "./DidYouKnowWords";
import { facts } from "./Facts";

/** The subjects we have facts for. A Section that the reader gave another name may be about something else by now. */
function subjectsIn(sections: EditionBundle["paper"]["sections"]): EditionBundle["paper"]["sections"] {
  return sections.filter(({ id, name }) => subjects.some((subject) => subject.id === id && subject.name === name));
}

type DidYouKnowInPaperProps = {
  bundle: Pick<EditionBundle, "date" | "printedOn" | "paper" | "withdrawnFacts">;
  /** Which facts were printed; tests pass their own. */
  store?: BackPageStore;
  /** The facts to choose from; tests pass their own. */
  stock?: Stock<readonly Fact[]>;
};

/**
 * The fact of this paper, for its date and its Sections, with the page it was written from and a way to say that it's
 * wrong. The phone chooses it and keeps which ones it printed; no server learns of either.
 */
export function DidYouKnowInPaper({
  bundle,
  store = backPageStore,
  stock = facts,
}: DidYouKnowInPaperProps): React.JSX.Element | null {
  const all = useStock(stock);
  return all === null ? null : (
    <ChosenFact
      key={JSON.stringify([paperDay(bundle), bundle.paper, bundle.withdrawnFacts])}
      bundle={bundle}
      store={store}
      all={all}
    />
  );
}

type ChosenFactProps = Required<Omit<DidYouKnowInPaperProps, "stock">> & { all: readonly Fact[] };

/**
 * Chosen once, when this paper comes to its end, and not again when another tab of the browser keeps a fact for its own
 * paper: two tabs with papers of different days would go on answering each other.
 */
function ChosenFact({ bundle, store, all }: ChosenFactProps): React.JSX.Element | null {
  const palette = usePalette();
  const [problem, setProblem] = useState<string | null>(null);
  const date = paperDay(bundle);
  const paperId = bundle.paper.id;
  const chosen = subjectsIn(bundle.paper.sections);
  const [{ fact, isKept }] = useState(() => {
    const { facts: printed, factOfPaper } = store.current();
    const last = factOfPaper[paperId];
    const kept = last?.date === date ? last.factId : null;
    const found = factOn(date, all, {
      subjects: chosen.map(({ id }) => id),
      printed,
      kept,
      withdrawn: bundle.withdrawnFacts,
    });
    return { fact: found, isKept: found?.id === kept };
  });
  useEffect(() => {
    if (fact !== null && !isKept) {
      store.keepFact(paperId, { date, factId: fact.id });
    }
  }, [store, paperId, date, fact, isKept]);
  if (fact === null) {
    return null;
  }
  const say = (line: string): void => {
    AccessibilityInfo.announceForAccessibility(line);
    setProblem(line);
  };
  const openSource = async (): Promise<void> => {
    setProblem(null);
    try {
      await showPublisherPage(fact.source.url, {
        controlsColor: palette.accent,
        toolbarColor: palette.paper,
        dismissButtonStyle: "close",
      });
    } catch (cause) {
      console.error(`The source of a fact did not open: ${fact.source.url}`, cause);
      say(pageFailed);
    }
  };
  const report = async (): Promise<void> => {
    setProblem(null);
    try {
      await Linking.openURL(reportUrl(fact));
    } catch (cause) {
      console.info("No app opened the email about a fact", cause);
      say(noMailApp);
    }
  };
  return (
    <DidYouKnowView
      label={didYouKnow}
      title={fact.title}
      text={fact.text}
      reason={reasonLine(fact, chosen.find(({ id }) => id === fact.subject)?.name)}
      writtenBy={writtenByLine}
      source={{ label: fact.source.name, onPress: () => void openSource() }}
      report={{ label: somethingWrong, onPress: () => void report() }}
      problem={problem}
    />
  );
}
