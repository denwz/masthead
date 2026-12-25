import { lastDelivery, type ShelfFrontPage, starterPapers } from "@slowpaper/core";
import {
  BackToPaper,
  PaperScreen,
  PaperShelf,
  type ShelfFrontPageView,
  type ShelfPageEntry,
  space,
  TextLink,
  Type,
} from "@slowpaper/ui";
import { Image } from "expo-image";
import { useEffect, useEffectEvent, useState } from "react";
import { AppState, ScrollView, StyleSheet, View } from "react-native";

import { aboutSlowpaper } from "../about/AboutWords";
import { deviceHasNetwork } from "../app-shell/Network";
import { router } from "../app-shell/Router";
import { readerClock } from "../delivery/DeliveryTime";
import { shownEdition } from "../edition/CurrentEdition";
import { liveDependencies } from "../edition/LiveDependencies";
import { isOutOfDate } from "../edition/OpenEdition";
import { localDate, shortDate } from "../edition/Words";
import { type OwnPaperStore, ownPaperStore, useOwnPaper } from "../own/OwnPaperStore";
import { type ChosenPaper, chosenPaper as deviceChosenPaper, type ReadPaper, useChosenPaper } from "./ChosenPaper";
import { type OpenedShelf, openShelf, type ShelfDependencies } from "./OpenShelf";
import { fetchPublishedShelf } from "./ShelfSource";
import {
  firstLaunch,
  offlineLine,
  ownPaperDescription,
  ownPaperKeptAside,
  readingThisOne,
  shelfPageLabel,
  switching,
} from "./ShelfWords";

function liveShelfDependencies(): ShelfDependencies {
  return {
    editionOf: liveDependencies,
    shown: shownEdition,
    fetchShelf: fetchPublishedShelf,
    delivery: () => lastDelivery(readerClock(), Date.now()),
    hasNetwork: deviceHasNetwork,
    log: (message, cause) => console.error(message, ...(cause === undefined ? [] : [cause])),
    note: (message, cause) => console.info(message, ...(cause === undefined ? [] : [cause])),
  };
}

/**
 * The front pages for the shelf; null until they arrive, or the shelf gives way to names and descriptions. A
 * reader who comes back to a shelf left open after a new delivery gets the new day's (spec 010, "The shelf", item 6).
 */
function useShelf(dependencies: () => ShelfDependencies): OpenedShelf | null {
  const [shelf, setShelf] = useState<OpenedShelf | null>(null);
  const [opening, setOpening] = useState(() => {
    const deps = dependencies();
    return { delivery: deps.delivery(), shown: deps.shown() };
  });
  useEffect(() => {
    let isCurrent = true;
    const deps = dependencies();
    async function load(): Promise<void> {
      let opened: OpenedShelf;
      try {
        opened = await openShelf(starterPapers, deps, opening.shown);
      } catch (cause) {
        deps.log("Opening the shelf failed", cause);
        opened = { frontPages: new Map(), offline: false };
      }
      if (isCurrent) {
        setShelf(opened);
      }
    }
    load();
    return () => {
      isCurrent = false;
    };
  }, [dependencies, opening]);

  const onReturn = useEffectEvent(() => {
    const deps = dependencies();
    const delivery = deps.delivery();
    const { shown } = opening;
    if (delivery !== opening.delivery || (shown !== null && isOutOfDate(shown, deps.editionOf(shown.paper.id)))) {
      setShelf(null);
      // The Edition under the shelf looks for its next paper on return too, so it no longer counts.
      setOpening({ delivery, shown: null });
    }
  });
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (appState) => {
      if (appState === "active") {
        onReturn();
      }
    });
    return () => subscription.remove();
  }, []);
  return shelf;
}

function frontPageView(frontPage: ShelfFrontPage): ShelfFrontPageView {
  const { lead } = frontPage;
  return {
    dateLine: shortDate(frontPage.date),
    headline: lead.headline,
    standfirst: lead.standfirst,
    source: lead.source,
    picture:
      lead.imageUrl === null ? null : (
        <Image source={{ uri: lead.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ),
    next: frontPage.next,
  };
}

function goBack(): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/");
  }
}

/**
 * Pick your paper (docs/specs/007-starter-papers.md, item 4): every Starter Paper's Edition as a front page in
 * miniature, and one tap to read it. Opened from the end of an Edition, it is the way to read another (item 6).
 */
export function ShelfScreen({
  fromEdition,
  dependencies = liveShelfDependencies,
  chosen = deviceChosenPaper,
  own = ownPaperStore,
  now = Date.now,
}: {
  /** Opened from the end of an Edition, with the Paper being read framed and the way back to it above. */
  fromEdition: boolean;
  /** Where the shelf comes from; tests pass their own. */
  dependencies?: () => ShelfDependencies;
  chosen?: ChosenPaper;
  own?: OwnPaperStore;
  now?: () => number;
}): React.JSX.Element {
  const shelf = useShelf(dependencies);
  const reading = useChosenPaper(chosen);
  const ownPaper = useOwnPaper(own)?.paper ?? null;
  const current: ReadPaper | null = fromEdition ? reading : null;
  const words = current === null ? firstLaunch : switching;

  const choose = async (paperId: string): Promise<void> => {
    try {
      await chosen.choose(paperId);
    } catch (cause) {
      console.error(`${paperId} could not be chosen`, cause);
      return;
    }
    // On a first launch the shelf is the home route, which turns into the Edition by itself.
    if (fromEdition) {
      goBack();
    }
  };

  const today = localDate(now());
  // The reader's own Paper comes first, so they can go back to it after reading another (decision 11).
  const papers = [
    ...(ownPaper === null ? [] : [{ id: ownPaper.id, name: ownPaper.name, description: ownPaperDescription }]),
    ...starterPapers,
  ];
  const pages: ShelfPageEntry[] = papers.map((paper) => {
    const frontPage = shelf?.frontPages.get(paper.id) ?? null;
    const isCurrent = paper.id === current?.id;
    return {
      id: paper.id,
      name: paper.name,
      description: paper.description,
      frontPage: frontPage === null ? null : frontPageView(frontPage),
      current: isCurrent,
      accessibilityLabel: shelfPageLabel(
        { name: paper.name, description: paper.description, current: isCurrent, frontPage },
        today,
      ),
      onPress: () => {
        choose(paper.id);
      },
    };
  });

  return (
    <PaperScreen>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          {current === null ? null : <BackToPaper paperName={current.name} onPress={goBack} />}
          <Type role="sectionTitle" accessibilityRole="header" style={styles.centred}>
            {words.heading}
          </Type>
          <Type role="summary" tone="muted" style={styles.centred}>
            {shelf?.offline ? offlineLine : words.line}
          </Type>
          {own.keptAside()?.from !== null ? null : (
            <Type role="summary" tone="muted" style={styles.centred}>
              {ownPaperKeptAside(null)}
            </Type>
          )}
        </View>
        {shelf === null ? null : (
          <>
            <PaperShelf pages={pages} currentLine={readingThisOne} />
            <View style={styles.foot}>
              <TextLink label={aboutSlowpaper} onPress={() => router.push("/about")} align="centre" />
            </View>
          </>
        )}
      </ScrollView>
    </PaperScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.xl, paddingBottom: space.xxl },
  heading: { gap: space.s, marginBottom: space.xl, paddingHorizontal: space.l },
  foot: { marginTop: space.l },
  centred: { textAlign: "center" },
});
