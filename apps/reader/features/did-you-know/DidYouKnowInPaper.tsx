import { type Fact, factOn } from "@slowpaper/core";
import { DidYouKnowView, usePalette } from "@slowpaper/ui";
import { useState } from "react";
import { AccessibilityInfo, Linking } from "react-native";

import { pageFailed } from "../about/AboutWords";
import { showPublisherPage } from "../article/PublisherPage";
import { didYouKnow, noMailApp, reasonLine, reportUrl, somethingWrong, writtenByLine } from "./DidYouKnowWords";
import { facts } from "./Facts";

/** The fact of this paper's date, with the page it was written from and a way to say that it's wrong. */
export function DidYouKnowInPaper({
  date,
  stock = facts,
}: {
  date: string;
  /** The facts to choose from; tests pass their own. */
  stock?: readonly Fact[];
}): React.JSX.Element | null {
  const palette = usePalette();
  const [problem, setProblem] = useState<string | null>(null);
  const fact = factOn(date, stock);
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
      reason={reasonLine(fact)}
      writtenBy={writtenByLine}
      source={{ label: fact.source.name, onPress: () => void openSource() }}
      report={{ label: somethingWrong, onPress: () => void report() }}
      problem={problem}
    />
  );
}
