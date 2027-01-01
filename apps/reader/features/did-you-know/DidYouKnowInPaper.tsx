import { type EditionBundle, type Fact, factOn, paperDay } from "@slowpaper/core";
import { DidYouKnowView, usePalette } from "@slowpaper/ui";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Linking } from "react-native";

import { pageFailed } from "../about/AboutWords";
import { showPublisherPage } from "../article/PublisherPage";
import { type BackPageStore, backPageStore, useBackPage } from "../back-page/BackPageStore";
import { didYouKnow, noMailApp, reasonLine, reportUrl, somethingWrong, writtenByLine } from "./DidYouKnowWords";
import { facts } from "./Facts";

/**
 * The fact of this paper, for its date and its Sections, with the page it was written from and a way to say that it's
 * wrong. The phone chooses it and keeps which ones it printed; no server learns of either.
 */
export function DidYouKnowInPaper({
  bundle,
  store = backPageStore,
  stock = facts,
}: {
  bundle: Pick<EditionBundle, "date" | "printedOn" | "paper" | "withdrawnFacts">;
  /** Which facts were printed; tests pass their own. */
  store?: BackPageStore;
  /** The facts to choose from; tests pass their own. */
  stock?: readonly Fact[];
}): React.JSX.Element | null {
  const palette = usePalette();
  const [problem, setProblem] = useState<string | null>(null);
  const printed = useBackPage(store).facts;
  const date = paperDay(bundle);
  const { sections } = bundle.paper;
  const fact = factOn(date, stock, {
    subjects: sections.map(({ id }) => id),
    printed,
    withdrawn: bundle.withdrawnFacts,
  });
  const toKeep = fact === null || printed[fact.id] === date ? null : fact.id;
  useEffect(() => {
    if (toKeep !== null) {
      store.keepFact(toKeep, date);
    }
  }, [store, toKeep, date]);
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
      reason={reasonLine(fact, sections.find(({ id }) => id === fact.subject)?.name)}
      writtenBy={writtenByLine}
      source={{ label: fact.source.name, onPress: () => void openSource() }}
      report={{ label: somethingWrong, onPress: () => void report() }}
      problem={problem}
    />
  );
}
