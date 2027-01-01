import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { Rule } from "../Rule";
import { Type } from "../Type";

export type BesideNewsProps = {
  /** The Front Page's stories, and how wide they are set. */
  news: ReactNode;
  newsWidth: number;
  /** The reader's own column: their day, their parked pages. */
  own: { key: string; content: ReactNode }[];
  ownWidth: number;
  /** Between the two, in points. */
  gap: number;
};

/** The Front Page with the reader's own column beside it, which VoiceOver reads after the news. */
export function BesideNews({ news, newsWidth, own, ownWidth, gap }: BesideNewsProps): React.JSX.Element {
  const line = { borderLeftColor: usePalette().rule, marginLeft: gap / 2, paddingLeft: gap / 2 - hairline };
  return (
    <View style={styles.page}>
      {/* Native views of their own, or VoiceOver would read across the two. */}
      <View collapsable={false} style={{ width: newsWidth }}>
        {news}
      </View>
      <View collapsable={false} style={[styles.own, line]}>
        {own.map(({ key, content }, index) => (
          <View key={key} style={{ width: ownWidth }}>
            {index === 0 ? null : <Rule weight="double" tone="ink" />}
            <View style={styles.part}>{content}</View>
          </View>
        ))}
      </View>
    </View>
  );
}

export type OwnPagesProps = { heading: string; pages: { key: string; page: ReactNode }[] };

/** The reader's parked pages in their own column. */
export function OwnPages({ heading, pages }: OwnPagesProps): React.JSX.Element {
  return (
    <View>
      <Type role="sectionTitle" accessibilityRole="header">
        {heading}
      </Type>
      {pages.map(({ key, page }, index) => (
        <View key={key}>
          {index === 0 ? null : <Rule />}
          <View style={styles.ownPage}>{page}</View>
        </View>
      ))}
    </View>
  );
}

const hairline = StyleSheet.hairlineWidth;

const styles = StyleSheet.create({
  page: { flexDirection: "row" },
  own: { borderLeftWidth: hairline },
  part: { paddingVertical: space.m },
  ownPage: { paddingTop: space.s },
});
