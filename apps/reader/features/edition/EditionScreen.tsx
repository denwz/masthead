import { type EditionBundle, layoutEdition, type LayoutRow, type PrintedStory } from "@masthead/core";
import {
  articleMeasure,
  Brief,
  Colophon,
  LeadStory,
  Masthead,
  PaperScreen,
  PictureStory,
  QuietLine,
  Rule,
  SectionHead,
  SectionIndex,
  singleColumnFontScale,
  space,
  StateMessage,
  StoryRow,
  TextStory,
  Type,
} from "@masthead/ui";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { Image } from "expo-image";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { diagnosticsEnabled } from "../diagnostics/Diagnostics";
import type { EditionDependencies, EditionNotice } from "./OpenEdition";
import { useEdition } from "./useEdition";
import {
  colophon,
  indexDetail,
  indexLabel,
  longDate,
  notArrived,
  lateLine,
  offlineLine,
  pageLine,
  pressesJammed,
  quietEdition,
  quietSectionLine,
} from "./Words";

/** The provisional Paper's name, for the masthead before an Edition has arrived (spec 004, item 3). */
const provisionalPaperName = "The Masthead Daily";

function localDate(now: number): string {
  const day = new Date(now);
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

async function openStory(story: PrintedStory): Promise<void> {
  try {
    await WebBrowser.openBrowserAsync(story.url);
  } catch (cause) {
    console.error(`Could not open ${story.url}`, cause);
  }
}

function Picture({ uri }: { uri: string }): React.JSX.Element {
  return <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />;
}

/** A story in the template its content earned. An image without a usable standfirst prints as a brief. */
function Story({ story, lead = false }: { story: PrintedStory; lead?: boolean }): React.JSX.Element {
  const onPress = (): void => {
    openStory(story);
  };
  const image = story.imageUrl;
  const renderImage = image === null ? undefined : (): ReactNode => <Picture uri={image} />;
  const common = { headline: story.headline, source: story.source, onPress };
  if (lead) {
    return <LeadStory {...common} standfirst={story.standfirst ?? undefined} renderImage={renderImage} />;
  }
  if (renderImage !== undefined && story.standfirst !== null) {
    return <PictureStory {...common} standfirst={story.standfirst} renderImage={renderImage} />;
  }
  if (story.standfirst !== null) {
    return <TextStory {...common} standfirst={story.standfirst} />;
  }
  return <Brief {...common} renderImage={renderImage} />;
}

function Column({ children }: { children: ReactNode }): React.JSX.Element {
  return <View style={styles.column}>{children}</View>;
}

/**
 * In development and TestFlight builds, a long press on the masthead opens the diagnostics screen
 * (spec 005, decision 6). It changes nothing a reader sees or hears: VoiceOver still reads the masthead.
 */
function DiagnosticsDoor({ children }: { children: ReactNode }): React.JSX.Element {
  if (!diagnosticsEnabled) {
    return <>{children}</>;
  }
  return (
    <Pressable accessible={false} onLongPress={() => router.push("/diagnostics")} testID="diagnostics-door">
      {children}
    </Pressable>
  );
}

type RowContext = {
  notice: EditionNotice;
  columns: 1 | 2;
  onOpenSection: (sectionId: string) => void;
};

function Row({ row, context }: { row: LayoutRow; context: RowContext }): React.JSX.Element {
  switch (row.kind) {
    case "masthead":
      return (
        <Column>
          <DiagnosticsDoor>
            <Masthead
              paperName={row.paperName}
              dateLine={longDate(row.date)}
              pageLine={row.pageCount === null ? undefined : pageLine(1, row.pageCount)}
            />
          </DiagnosticsDoor>
          {context.notice === null ? null : (
            <Type role="credit" tone="muted" style={styles.notice}>
              {context.notice === "late" ? lateLine(row.date) : offlineLine(row.date, context.notice === "offline")}
            </Type>
          )}
        </Column>
      );
    case "lead":
      return (
        <Column>
          <View style={styles.lead}>
            <Story story={row.story} lead />
          </View>
        </Column>
      );
    case "storyRow":
      return (
        <Column>
          {row.key === "front:0" ? null : <Rule />}
          <StoryRow columns={context.columns === 1 || row.stories.length === 1 ? 1 : 2}>
            {row.stories.map((story) => (
              <Story key={story.key} story={story} />
            ))}
          </StoryRow>
        </Column>
      );
    case "sectionIndex":
      return (
        <Column>
          <SectionIndex
            label={indexLabel}
            sections={row.sections.map((section) => ({
              id: section.sectionId,
              name: section.name,
              detail: indexDetail(section),
            }))}
            onOpen={context.onOpenSection}
          />
        </Column>
      );
    case "sectionHead":
      return (
        <Column>
          <SectionHead name={row.name} pageLine={pageLine(row.page, row.pageCount)} />
        </Column>
      );
    case "story":
      return (
        <Column>
          {row.first ? null : <Rule />}
          <View style={styles.sectionStory}>
            <Story story={row.story} />
          </View>
        </Column>
      );
    case "quietSection":
      return (
        <Column>
          <QuietLine text={quietSectionLine(row)} />
        </Column>
      );
    case "quietEdition":
      return (
        <Column>
          <StateMessage title={quietEdition.title} body={quietEdition.body} />
        </Column>
      );
    case "end": {
      const words = colophon(row);
      return (
        <Column>
          <Colophon
            paperName={row.paperName}
            line={words.line}
            nextLine={words.nextLine}
            detail={row.storyCount === 0 ? undefined : words.detail}
          />
        </Column>
      );
    }
  }
}

function PrintedEdition({ bundle, notice }: { bundle: EditionBundle; notice: EditionNotice }): React.JSX.Element {
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const list = useRef<FlashListRef<LayoutRow>>(null);
  const columns = 2;
  const rows = layoutEdition(bundle, { columns, fontScale, singleColumnFontScale });

  const onOpenSection = (sectionId: string): void => {
    const index = rows.findIndex((row) => row.kind === "sectionHead" && row.sectionId === sectionId);
    if (index >= 0) {
      // FlashList adds viewOffset to the target, so a negative offset leaves the head clear of the status bar.
      list.current?.scrollToIndex({ index, animated: true, viewOffset: -(insets.top + space.m) });
    }
  };
  const context: RowContext = { notice, columns, onOpenSection };

  return (
    <PaperScreen>
      <FlashList
        ref={list}
        data={rows}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.kind}
        renderItem={({ item }) => <Row row={item} context={context} />}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      />
    </PaperScreen>
  );
}

function Notice({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
}): React.JSX.Element {
  const [today] = useState(() => localDate(Date.now()));
  return (
    <PaperScreen>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Column>
          <Masthead paperName={provisionalPaperName} dateLine={longDate(today)} />
          {title.length === 0 ? null : <StateMessage title={title} body={body} action={action} />}
        </Column>
      </ScrollView>
    </PaperScreen>
  );
}

/** Today's Edition from its masthead to its end, or the calm message that stands in for it. */
export function EditionScreen({
  dependencies,
}: {
  /** Where the Edition comes from; tests pass their own. */
  dependencies?: () => EditionDependencies;
}): React.JSX.Element {
  const { state, retry } = useEdition(dependencies);
  switch (state.kind) {
    case "loading":
      return <Notice title="" body="" />;
    case "ready":
      return <PrintedEdition bundle={state.bundle} notice={state.notice} />;
    case "error":
      return (
        <Notice
          title={pressesJammed.title}
          body={pressesJammed.body}
          action={{ label: pressesJammed.action, onPress: retry }}
        />
      );
    case "notArrived":
      return <Notice title={notArrived.title} body={notArrived.body} />;
  }
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  column: { width: "100%", maxWidth: articleMeasure, alignSelf: "center", paddingHorizontal: space.l },
  notice: { textAlign: "center", marginTop: space.m },
  lead: { paddingVertical: space.l },
  sectionStory: { paddingVertical: space.l },
});
