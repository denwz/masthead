import { useState } from "react";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";

import { singleColumnFontScale, space } from "../../tokens/Layout";
import { Type } from "../Type";
import { ShelfPage, type ShelfPageProps } from "./ShelfPage";

/** Share of the screen's width a page takes, so the next one shows at the edge (spec 007, decision 7). */
const pageShare = 0.8;

/** Finds the pager in tests and in the end-to-end flows, which swipe it. */
export const paperShelfTestId = "paper-shelf";

export type ShelfPageEntry = Omit<ShelfPageProps, "width" | "large"> & { id: string };

export type PaperShelfProps = {
  /** Every Paper, in the definitions' order. */
  pages: ShelfPageEntry[];
  /** Under the page of the Paper being read, such as "You’re reading this one". */
  currentLine: string;
};

/** The pages side by side, swiped across, with the shown Paper's description and place under them. */
export function PaperShelf({ pages, currentLine }: PaperShelfProps): React.JSX.Element {
  const { width, fontScale } = useWindowDimensions();
  const large = fontScale >= singleColumnFontScale;
  const pageWidth = large ? width - 2 * space.l : Math.round(width * pageShare);
  const step = pageWidth + space.m;
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      pages.findIndex((page) => page.current),
    ),
  );
  const [openingOffset] = useState(() => ({ x: index * step, y: 0 }));
  const shown = pages[index];
  const settle = (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
    const settled = Math.round(event.nativeEvent.contentOffset.x / step);
    setIndex(Math.min(Math.max(settled, 0), pages.length - 1));
  };
  return (
    <View>
      <ScrollView
        testID={paperShelfTestId}
        horizontal
        decelerationRate="fast"
        snapToInterval={step}
        showsHorizontalScrollIndicator={false}
        contentOffset={openingOffset}
        onMomentumScrollEnd={settle}
        contentContainerStyle={[styles.pages, { paddingHorizontal: (width - pageWidth) / 2 }]}
      >
        {pages.map(({ id, ...page }) => (
          <ShelfPage key={id} {...page} width={pageWidth} large={large} />
        ))}
      </ScrollView>
      {shown === undefined ? null : (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.caption}>
          {shown.current ? (
            <Type role="sectionLabel" tone="accent" style={styles.centred}>
              {currentLine}
            </Type>
          ) : null}
          {shown.frontPage === null ? null : (
            <Type role="summary" tone="muted" style={styles.centred}>
              {shown.description}
            </Type>
          )}
          <Type role="dateline" tone="muted" style={styles.centred}>
            {`${index + 1} of ${pages.length}`}
          </Type>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pages: { gap: space.m },
  caption: { gap: space.s, marginTop: space.l, paddingHorizontal: space.xl },
  centred: { textAlign: "center" },
});
