import { space, Type, usePalette } from "@masthead/ui";
import type { ReactNode } from "react";
import { useRef } from "react";
import { ScrollView, type ScrollViewInstance, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { allStories, type DesignEdition, designEdition } from "./Fixture";
import {
  Colophon,
  Column,
  LeadStory,
  Masthead,
  SectionHead,
  SectionIndex,
  SectionStories,
  StateMessage,
  StoryRows,
} from "./Parts";

function Paper({ children, scrollRef }: { children: ReactNode; scrollRef?: React.Ref<ScrollViewInstance> }): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.fill, { backgroundColor: palette.paper }]}>
      <ScrollView ref={scrollRef} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        {children}
      </ScrollView>
      <View style={[styles.statusBar, { height: insets.top, backgroundColor: palette.paper }]} />
    </View>
  );
}

function colophonDetail(edition: DesignEdition): string {
  const stories = allStories(edition);
  const sources = new Set(stories.map((story) => story.source));
  return `${stories.length} stories from ${sources.size} of your sources, in ${edition.pageCount} pages.`;
}

export function EditionDesign(): React.JSX.Element {
  const edition = designEdition;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const sectionOffsets = useRef(new Map<string, number>());
  const insets = useSafeAreaInsets();

  function openSection(sectionId: string): void {
    const y = sectionOffsets.current.get(sectionId);
    if (y !== undefined) {
      scrollRef.current?.scrollTo({ y: y - insets.top - space.m, animated: true });
    }
  }

  return (
    <Paper scrollRef={scrollRef}>
      <Column>
        <Masthead paperName={edition.paperName} date={edition.date} page={`Page 1 of ${edition.pageCount}`} />
        <View style={styles.lead}>
          <LeadStory story={edition.lead} />
        </View>
        <StoryRows stories={edition.secondaries} />
        <SectionIndex sections={edition.sections} onOpen={openSection} />
      </Column>
      {edition.sections.map((section) => (
        <View
          key={section.id}
          style={styles.fullWidth}
          onLayout={(event) => sectionOffsets.current.set(section.id, event.nativeEvent.layout.y)}
        >
          <Column>
            <SectionHead section={section} pageCount={edition.pageCount} />
            <SectionStories section={section} />
          </Column>
        </View>
      ))}
      <Column>
        <Colophon
          paperName={edition.paperName}
          shortDate={edition.shortDate}
          nextEdition={edition.nextEdition}
          detail={colophonDetail(edition)}
        />
      </Column>
    </Paper>
  );
}

export function LoadingDesign(): React.JSX.Element {
  return (
    <Paper>
      <Column>
        <Masthead paperName={designEdition.paperName} date={designEdition.date} />
      </Column>
    </Paper>
  );
}

export function QuietDayDesign(): React.JSX.Element {
  const edition = designEdition;
  return (
    <Paper>
      <Column>
        <Masthead paperName={edition.paperName} date={edition.date} />
        <StateMessage title="A quiet day." body="Nothing new from your sources since yesterday's paper." />
        <Colophon paperName={edition.paperName} shortDate={edition.shortDate} nextEdition={edition.nextEdition} />
      </Column>
    </Paper>
  );
}

export function ErrorDesign(): React.JSX.Element {
  return (
    <Paper>
      <Column>
        <Masthead paperName={designEdition.paperName} date={designEdition.date} />
        <StateMessage
          title="The presses jammed."
          body="Today's paper didn't come through. It may take a moment to set right."
          action={{ label: "Try again", onPress: () => undefined }}
        />
      </Column>
    </Paper>
  );
}

export function OfflineDesign(): React.JSX.Element {
  const edition = designEdition;
  return (
    <Paper>
      <Column>
        <Masthead paperName={edition.paperName} date={edition.date} page={`Page 1 of ${edition.pageCount}`} />
        <Type role="credit" tone="muted" style={styles.offline}>
          {"You're offline. Today's paper is already here."}
        </Type>
        <View style={styles.lead}>
          <LeadStory story={edition.lead} />
        </View>
        <StoryRows stories={edition.secondaries} />
      </Column>
    </Paper>
  );
}

export function NotArrivedDesign(): React.JSX.Element {
  return (
    <Paper>
      <Column>
        <Masthead paperName={designEdition.paperName} date={designEdition.date} />
        <StateMessage
          title="Today's paper hasn't arrived."
          body="You're offline, and this phone doesn't have today's paper yet. It will come through as soon as you're back online."
        />
      </Column>
    </Paper>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  statusBar: { position: "absolute", top: 0, left: 0, right: 0 },
  content: { alignItems: "center", paddingBottom: space.xxl },
  fullWidth: { width: "100%", alignItems: "center" },
  lead: { paddingTop: space.l, paddingBottom: space.l },
  offline: { textAlign: "center", marginTop: space.m },
});
