import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { Type } from "../Type";

export type DailyCornerProps = {
  label: string;
  facts: string[];
};

/** Small facts of the day in a double frame, at the foot of the Front Page (docs/specs/016-a-warmer-paper.md, item 11). */
export function DailyCorner({ label, facts }: DailyCornerProps): React.JSX.Element {
  const line = { borderColor: usePalette().ink };
  return (
    <View style={[styles.frame, line]}>
      <View style={[styles.box, line]}>
        <Type role="sectionLabel" tone="accent" accessibilityRole="header" style={styles.centred}>
          {label}
        </Type>
        {facts.map((text) => (
          <Type key={text} role="summary" style={styles.centred}>
            {text}
          </Type>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderWidth: StyleSheet.hairlineWidth, padding: space.xs / 2, marginTop: space.l },
  box: { borderWidth: StyleSheet.hairlineWidth * 2, padding: space.m, gap: space.s },
  centred: { textAlign: "center" },
});
