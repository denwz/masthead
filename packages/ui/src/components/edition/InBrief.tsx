import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { Type } from "../Type";

export type InBriefProps = {
  label: string;
  /** The headlines, by column: VoiceOver reads each column from its top. */
  columns: ReactNode[][];
};

/** A Section's last stories, as headlines side by side (docs/specs/016-a-warmer-paper.md, item 3). */
export function InBrief({ label, columns }: InBriefProps): React.JSX.Element {
  return (
    <View style={styles.block}>
      <Rule weight="thin" tone="ink" />
      <Type role="sectionLabel" tone="accent" accessibilityRole="header">
        {label}
      </Type>
      <View style={styles.columns}>
        {columns.map((headlines, index) => (
          // Kept as a native view, or VoiceOver would read across the columns instead of down each one.
          <View key={index} collapsable={false} style={styles.column}>
            {headlines}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.m, paddingBottom: space.l },
  columns: { flexDirection: "row", gap: space.l },
  column: { flex: 1, gap: space.l },
});
