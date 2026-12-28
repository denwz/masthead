import { type ComponentRef, useEffect, useEffectEvent, useRef, useState } from "react";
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
import { pageProportion, ShelfPage, type ShelfPageProps } from "./ShelfPage";

/** Share of the screen's width a page takes, so the next one shows at the edge (spec 007, decision 7). */
const pageShare = 0.8;

/** Height of the window around the pages, in points: the shelf's heading above them and the caption below. */
const roomAroundPages = 250;

/** Narrowest a page gets, in points, however low the window is: at the largest text sizes its words need more room. */
const narrowestPage = { usual: 240, large: 360 };

/** Finds the pager in tests. */
export const paperShelfTestId = "paper-shelf";

export type ShelfPageEntry = Omit<ShelfPageProps, "width" | "large"> & { id: string };

export type PaperShelfProps = {
  /** Every Paper, in the definitions' order. */
  pages: ShelfPageEntry[];
  /** Under the page of the Paper being read, such as "You’re reading this one". */
  currentLine: string;
};

/** What stands under a page: whether it is being read, its description and its place. VoiceOver reads the page instead. */
function Caption({
  page,
  currentLine,
  place,
}: {
  page: ShelfPageEntry;
  currentLine: string;
  place?: string;
}): React.JSX.Element {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.caption}>
      {page.current ? (
        <Type role="sectionLabel" tone="accent" style={styles.centred}>
          {currentLine}
        </Type>
      ) : null}
      {page.frontPage === null ? null : (
        <Type role="summary" tone="muted" style={styles.centred}>
          {page.description}
        </Type>
      )}
      {place === undefined ? null : (
        <Type role="dateline" tone="muted" style={styles.centred}>
          {place}
        </Type>
      )}
    </View>
  );
}

/**
 * The pages side by side, swiped across. A whole page fits the height of the window. Where two fit its width, each has
 * its caption under it; otherwise the shown one stands in the middle, with its caption and place.
 */
export function PaperShelf({ pages, currentLine }: PaperShelfProps): React.JSX.Element {
  const { width, height, fontScale } = useWindowDimensions();
  const large = fontScale >= singleColumnFontScale;
  const widestPage = large ? width - 2 * space.l : width * pageShare;
  const wholePage = (height - roomAroundPages) / pageProportion;
  const pageWidth = Math.round(
    Math.min(widestPage, Math.max(wholePage, large ? narrowestPage.large : narrowestPage.usual)),
  );
  // In a window that low, such as a phone's on its side, a picture would push the headline out of view.
  const hasRoomForPictures = wholePage >= narrowestPage.usual;
  const step = pageWidth + space.m;
  const severalInView = width >= 2 * step + 2 * space.xl;
  const margin = severalInView ? space.xl : (width - pageWidth) / 2;
  /** How far the row scrolls. Side by side, it ends before the last pages can stand at the left edge. */
  const end = Math.max(2 * margin + pages.length * step - space.m - width, 0);
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      pages.findIndex((page) => page.current),
    ),
  );
  const [openingOffset] = useState(() => ({ x: index * step, y: 0 }));
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const keepPlace = useEffectEvent(() => scroll.current?.scrollTo({ x: index * step, animated: false }));
  useEffect(() => {
    keepPlace();
  }, [step, width]);
  const shown = pages[index];
  const settle = (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
    const { x } = event.nativeEvent.contentOffset;
    // iOS reports the app's own scrolling here too. Where the shown page already is, the reader chose nothing new.
    if (Math.abs(x - Math.min(index * step, end)) < 1) {
      return;
    }
    setIndex(x > end - 1 ? pages.length - 1 : Math.max(Math.round(x / step), 0));
  };
  return (
    <View>
      <ScrollView
        ref={scroll}
        testID={paperShelfTestId}
        horizontal
        decelerationRate="fast"
        snapToInterval={step}
        showsHorizontalScrollIndicator={false}
        contentOffset={openingOffset}
        onMomentumScrollEnd={settle}
        contentContainerStyle={[styles.content, { paddingHorizontal: margin }]}
      >
        <View>
          <View style={styles.pages}>
            {pages.map(({ id, frontPage, ...page }) => (
              <ShelfPage
                key={id}
                {...page}
                frontPage={frontPage === null || hasRoomForPictures ? frontPage : { ...frontPage, picture: null }}
                width={pageWidth}
                large={large}
              />
            ))}
          </View>
          {severalInView ? (
            <View style={styles.pages}>
              {pages.map((page) => (
                <View key={page.id} style={{ width: pageWidth }}>
                  <Caption page={page} currentLine={currentLine} />
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
      {severalInView || shown === undefined ? null : (
        <Caption page={shown} currentLine={currentLine} place={`${index + 1} of ${pages.length}`} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: "center" },
  pages: { flexDirection: "row", gap: space.m },
  caption: { gap: space.s, marginTop: space.l, paddingHorizontal: space.xl },
  centred: { textAlign: "center" },
});
