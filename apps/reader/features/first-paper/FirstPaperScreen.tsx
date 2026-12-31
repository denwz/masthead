import { ownPaperId, paperOfSubjects, subjects, subjectsAtFirst } from "@slowpaper/core";
import { articleMeasure, Nameplate, PaperScreen, PrimaryButton, space, TextLink, Type, WordTicks } from "@slowpaper/ui";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { aboutSlowpaper, appName } from "../about/AboutWords";
import { deviceHasNetwork, type NetworkCheck } from "../app-shell/Network";
import { router } from "../app-shell/Router";
import { useWhenActive } from "../app-shell/useWhenActive";
import { type OwnPaperStore, ownPaperStore } from "../own/OwnPaperStore";
import { type ChosenPaper, chosenPaper } from "../shelf/ChosenPaper";
import { ownPaperGone } from "../shelf/ShelfWords";
import { howTo, offline, paperNotSaved, printMyPaper, promise, question, readFinished } from "./FirstPaperWords";

const options = subjects.map(({ id, name }) => ({ id, label: name }));

/** A new reader's first page: one question, answered already, and a paper of their own (spec 021, step 6). */
export function FirstPaperScreen({
  own = ownPaperStore,
  chosen = chosenPaper,
  hasNetwork = deviceHasNetwork,
}: {
  own?: OwnPaperStore;
  chosen?: ChosenPaper;
  hasNetwork?: NetworkCheck;
}): React.JSX.Element {
  const [ticked, setTicked] = useState(subjectsAtFirst);
  const [isPrinting, setIsPrinting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const [isOffline, setIsOffline] = useState(false);
  useWhenActive(() => {
    hasNetwork().then(
      (has) => setIsOffline(!has),
      (cause: unknown) => console.error("The network could not be checked", cause),
    );
  }, "");

  const print = async (): Promise<void> => {
    setIsPrinting(true);
    setProblem(null);
    try {
      // A paper that couldn't be read at first may be there by now: then that one opens.
      if (own.current() === null) {
        await own.start(paperOfSubjects(ticked));
      }
      // The home route turns into the Edition by itself.
      await chosen.choose(ownPaperId);
    } catch (cause) {
      console.error("The first paper could not be made", cause);
      setProblem(paperNotSaved);
      setIsPrinting(false);
    }
  };

  return (
    <PaperScreen>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        testID="first-paper"
      >
        <Nameplate paperName={appName} size="large" accessibilityRole="header" />
        <Type role="standfirst" style={styles.centred}>
          {promise}
        </Type>
        {own.keptAside() === null ? null : <Type role="summary">{ownPaperGone}</Type>}
        <View style={styles.question}>
          <Type role="headline" accessibilityRole="header">
            {question}
          </Type>
          <Type role="summary" tone="muted">
            {howTo}
          </Type>
        </View>
        <WordTicks options={options} ticked={ticked} onChange={setTicked} />
        {isOffline ? <Type role="summary">{offline}</Type> : null}
        {problem === null ? null : <Type role="summary">{problem}</Type>}
        <PrimaryButton label={printMyPaper} onPress={print} disabled={isPrinting || ticked.length === 0} />
        <View>
          <TextLink label={readFinished} onPress={() => router.push("/shelf")} align="centre" />
          <TextLink label={aboutSlowpaper} onPress={() => router.push("/about")} align="centre" />
        </View>
      </ScrollView>
    </PaperScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    width: "100%",
    maxWidth: articleMeasure,
    alignSelf: "center",
    paddingTop: space.xl,
    paddingBottom: space.xxl,
    paddingHorizontal: space.l,
    gap: space.l,
  },
  centred: { textAlign: "center" },
  question: { marginTop: space.l, gap: space.xs },
});
