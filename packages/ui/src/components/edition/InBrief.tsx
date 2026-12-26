import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { Type } from "../Type";

export type InBriefProps = {
  label: string;
  children: ReactNode;
};

/** A Section's last stories, as headlines (docs/specs/016-a-warmer-paper.md, item 3). */
export function InBrief({ label, children }: InBriefProps): React.JSX.Element {
  return (
    <View style={styles.block}>
      <Rule weight="thin" tone="ink" />
      <Type role="sectionLabel" tone="accent" accessibilityRole="header">
        {label}
      </Type>
      <View style={styles.headlines}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.m, paddingBottom: space.l },
  headlines: { gap: space.l },
});
