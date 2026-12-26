import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { columnGap, space } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { Rule } from "../Rule";

export type StoryColumnsProps = {
  /** A story across the first columns, its width in points, and on a wide page the stories under it. */
  across?: { story: ReactNode; width: number; under?: { columns: ReactNode[][]; columnWidth: number } };
  /** The other stories, by column: VoiceOver reads each column from its top. */
  columns: ReactNode[][];
  columnWidth: number;
  /** Between two columns, in points. */
  gap?: number;
};

/** Stories side by side in columns, with a rule between them (docs/specs/016-a-warmer-paper.md, item 6). */
export function StoryColumns({ across, columns, columnWidth, gap = columnGap }: StoryColumnsProps): React.JSX.Element {
  const under = across?.under;
  return (
    <View>
      <Rule weight="thin" tone="ink" />
      <View style={styles.block}>
        {across === undefined ? null : (
          // Not a native view of its own: VoiceOver then reads the columns beside the story before those under it.
          <View style={{ width: across.width }}>
            <View collapsable={false} style={under === undefined ? styles.across : styles.story}>
              {across.story}
            </View>
            {under === undefined || under.columns.length === 0 ? null : (
              <>
                <Rule weight="thin" tone="ink" />
                <View style={styles.block}>
                  <Columns columns={under.columns} columnWidth={under.columnWidth} gap={gap} />
                </View>
              </>
            )}
          </View>
        )}
        <Columns columns={columns} columnWidth={columnWidth} gap={gap} afterAnother={across !== undefined} />
      </View>
    </View>
  );
}

function Columns({
  columns,
  columnWidth,
  gap,
  afterAnother = false,
}: {
  columns: ReactNode[][];
  columnWidth: number;
  gap: number;
  /** Whether something stands before the first column. */
  afterAnother?: boolean;
}): React.JSX.Element {
  // The hairline is part of the gap, so the columns keep their width.
  const nextTo = {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: usePalette().rule,
    marginLeft: gap / 2,
    paddingLeft: gap / 2 - StyleSheet.hairlineWidth,
  };
  return (
    <>
      {columns.map((stories, column) => (
        // Kept as a native view, or VoiceOver would read across the columns instead of down each one.
        <View key={column} collapsable={false} style={column === 0 && !afterAnother ? null : nextTo}>
          {stories.map((story, index) => (
            <View key={index} style={{ width: columnWidth }}>
              {index === 0 ? null : <Rule />}
              <View style={styles.story}>{story}</View>
            </View>
          ))}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  block: { flexDirection: "row" },
  across: { paddingVertical: space.l },
  story: { paddingVertical: space.m },
});
