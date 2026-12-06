import { FlashList, FlashListRef } from "@shopify/flash-list";
import { useCallback, useMemo, useRef } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import ColumnsRow from "@/components/ColumnsRow";
import EndOfEdition from "@/components/EndOfEdition";
import LeadStory from "@/components/LeadStory";
import Masthead from "@/components/Masthead";
import SectionHead from "@/components/SectionHead";
import SectionIndex from "@/components/SectionIndex";
import { singleColumnFontScale, space, tabletBreakpoint, usePalette } from "@/design/Tokens";
import { layoutEdition, Row } from "@/edition/Layout";
import { sampleEdition } from "@/edition/SampleEdition";
import { Section } from "@/edition/Types";

const maxPageWidth = 1180;

export default function EditionScreen(): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const listRef = useRef<FlashListRef<Row>>(null);

  const isLargeText = fontScale >= singleColumnFontScale;
  const isWide = width >= tabletBreakpoint && !isLargeText;
  const columnCount = isWide ? 3 : 1;
  const secondariesPerRow = isLargeText ? 1 : 2;
  const gutter = isWide ? space.xxl : space.l;
  const { rows, sectionRowIndex } = useMemo(
    () => layoutEdition(sampleEdition, columnCount, secondariesPerRow),
    [columnCount, secondariesPerRow],
  );

  const openSection = useCallback(
    (section: Section) => {
      const index = sectionRowIndex[section.id];
      if (index !== undefined) {
        listRef.current?.scrollToIndex({ index, animated: true });
      }
    },
    [sectionRowIndex],
  );

  const renderRow = useCallback(
    ({ item }: { item: Row }) => {
      switch (item.kind) {
        case "masthead":
          return (
            <Masthead
              paperName={sampleEdition.paperName}
              dateLine={sampleEdition.dateLine}
              issue={sampleEdition.issue}
              isWide={isWide}
            />
          );
        case "lead":
          return <LeadStory story={item.story} rail={item.rail} isWide={isWide} isFrontPage={item.key === "front-lead"} />;
        case "columns":
          return (
            <ColumnsRow
              stories={item.stories}
              variant={item.variant}
              columnCount={isWide && item.variant === "brief" ? columnCount : 1}
              isWide={isWide}
            />
          );
        case "sectionIndex":
          return <SectionIndex sections={sampleEdition.sections} onOpenSection={openSection} />;
        case "sectionHead":
          return <SectionHead section={item.section} paperName={sampleEdition.paperName} />;
        case "end":
          return (
            <EndOfEdition
              paperName={sampleEdition.paperName}
              dateLine={sampleEdition.dateLine}
              storyCount={sampleEdition.stories.length}
              nextEdition={sampleEdition.nextEdition}
            />
          );
      }
    },
    [columnCount, isWide, openSection],
  );

  return (
    <View style={[styles.screen, { backgroundColor: palette.paper }]}>
      <FlashList
        ref={listRef}
        data={rows}
        renderItem={renderRow}
        keyExtractor={(row) => row.key}
        getItemType={(row) => (row.kind === "columns" ? `${row.kind}-${row.variant}` : row.kind)}
        contentContainerStyle={{
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingHorizontal: gutter + Math.max(0, (width - maxPageWidth) / 2),
        }}
      />
      <View
        pointerEvents="none"
        style={[styles.statusBarBacking, { height: insets.top, backgroundColor: palette.paper }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  statusBarBacking: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
});
