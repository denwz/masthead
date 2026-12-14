import { Children, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";

export type StoryRowProps = {
  columns: 1 | 2;
  children: ReactNode;
};

/** One row of stories in equal columns. A row with fewer stories than columns keeps the column width. */
export function StoryRow({ columns, children }: StoryRowProps): React.JSX.Element {
  const stories = Children.toArray(children);
  const emptyCells = Math.max(columns - stories.length, 0);
  return (
    <View style={styles.row}>
      {stories.map((story, index) => (
        <View key={index} style={styles.cell}>
          {story}
        </View>
      ))}
      {Array.from({ length: emptyCells }, (_, index) => (
        <View key={`empty-${index}`} style={styles.cell} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space.l, paddingVertical: space.l },
  cell: { flex: 1 },
});
