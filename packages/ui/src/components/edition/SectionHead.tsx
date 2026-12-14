import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { Type } from "../Type";

export type SectionHeadProps = {
  name: string;
  pageLine: string;
};

export function SectionHead({ name, pageLine }: SectionHeadProps): React.JSX.Element {
  return (
    <View style={styles.head}>
      <Rule weight="heavy" tone="ink" />
      <View style={styles.titleRow}>
        <Type role="sectionTitle" accessibilityRole="header">
          {name}
        </Type>
        <Type role="credit" tone="muted">
          {pageLine}
        </Type>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { marginTop: space.xxl, gap: space.s },
  titleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    columnGap: space.l,
  },
});
