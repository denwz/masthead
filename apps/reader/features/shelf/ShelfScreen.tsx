import { editionDate, type ShelfFrontPage, starterPapers } from "@slowpaper/core";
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
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { aboutSlowpaper } from "../about/AboutWords";
import { phoneTimezone } from "../delivery/DeliveryTime";
import { savedEditionStore } from "../edition/SavedEdition";
import { localDate, shortDate } from "../edition/Words";
import { type OwnPaperStore, ownPaperStore, useOwnPaper } from "../own/OwnPaperStore";
import { type ChosenPaper, chosenPaper as deviceChosenPaper, type ReadPaper, useChosenPaper } from "./ChosenPaper";
import { type OpenedShelf, openShelf, type ShelfDependencies } from "./OpenShelf";
import { shelfSource } from "./ShelfSource";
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
    fetchShelf: shelfSource(),
    storeFor: savedEditionStore,
    log: (message, cause) => console.error(message, ...(cause === undefined ? [] : [cause])),
    note: (message, cause) => console.info(message, ...(cause === undefined ? [] : [cause])),
  };
}

/** The front pages for the shelf; null until they arrive, or the shelf gives way to names and descriptions. */
function useShelf(dependencies: () => ShelfDependencies): OpenedShelf | null {
  const [shelf, setShelf] = useState<OpenedShelf | null>(null);
  useEffect(() => {
    let isCurrent = true;
    const deps = dependencies();
    async function load(): Promise<void> {
      let opened: OpenedShelf;
      try {
        opened = await openShelf(starterPapers, deps);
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
  }, [dependencies]);
  return shelf;
}

/**
 * A front page dated where the reader is: the phone's calendar date of the Edition's cutoff (spec 010, item
 * 5). A shelf printed before front pages carried their cutoff keeps the date it was printed with.
 */
export function datedWhereRead(frontPage: ShelfFrontPage, timezone: string): ShelfFrontPage {
  return frontPage.cutoff === null ? frontPage : { ...frontPage, date: editionDate(frontPage.cutoff, timezone) };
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
 * Pick your paper (docs/specs/007-starter-papers.md, item 4): every Starter Paper as today's front page in
 * miniature, and one tap to read it. Opened from the end of an Edition, it is the way to read another (item 6).
 */
export function ShelfScreen({
  fromEdition,
  dependencies = liveShelfDependencies,
  chosen = deviceChosenPaper,
  own = ownPaperStore,
  now = Date.now,
  timezone = phoneTimezone(),
}: {
  /** Opened from the end of an Edition, with the Paper being read framed and the way back to it above. */
  fromEdition: boolean;
  /** Where the shelf comes from; tests pass their own. */
  dependencies?: () => ShelfDependencies;
  chosen?: ChosenPaper;
  own?: OwnPaperStore;
  now?: () => number;
  /** The phone's timezone; tests pass their own. */
  timezone?: string;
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
    const printed = shelf?.frontPages.get(paper.id) ?? null;
    const frontPage = printed === null ? null : datedWhereRead(printed, timezone);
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
