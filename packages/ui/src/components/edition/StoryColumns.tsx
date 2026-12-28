import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { columnGap, space } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { Rule } from "../Rule";

export type StoryColumnsProps = {
  /** A story across the first columns, and its width in points. */
  across?: { story: ReactNode; width: number };
  /** The other stories, by column: VoiceOver reads each column from its top. */
  columns: ReactNode[][];
  columnWidth: number;
};

/** Stories side by side in columns, with a rule between them (docs/specs/016-a-warmer-paper.md, item 6). */
export function StoryColumns({ across, columns, columnWidth }: StoryColumnsProps): React.JSX.Element {
  const palette = usePalette();
  const nextTo = [styles.nextTo, { borderLeftColor: palette.rule }];
  return (
    <View>
      <Rule weight="thin" tone="ink" />
      <View style={styles.block}>
        {across === undefined ? null : (
          <View collapsable={false} style={[styles.across, { width: across.width }]}>
            {across.story}
          </View>
        )}
        {columns.map((stories, column) => (
          // Kept as a native view, or VoiceOver would read across the columns instead of down each one.
          <View key={column} collapsable={false} style={across === undefined && column === 0 ? null : nextTo}>
            {stories.map((story, index) => (
              <View key={index} style={{ width: columnWidth }}>
                {index === 0 ? null : <Rule />}
                <View style={styles.story}>{story}</View>
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { flexDirection: "row" },
  across: { paddingVertical: space.l },
  // The hairline is part of the gap, so the columns keep their width.
  nextTo: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    marginLeft: columnGap / 2,
    paddingLeft: columnGap / 2 - StyleSheet.hairlineWidth,
  },
  story: { paddingVertical: space.m },
});
