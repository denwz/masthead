import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { pressedOpacity, singleColumnFontScale, space, touchTarget } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { Type } from "../Type";

export type TickRowProps = {
  title: string;
  /** Beside the title, such as a language. */
  aside?: string;
  /** Under the title, one neutral line. */
  detail?: string;
  ticked: boolean;
  onChange: (ticked: boolean) => void;
};

/** One row of a list to pick from, with a box as on a printed form; a tick box to VoiceOver. */
export function TickRow({ title, aside, detail, ticked, onChange }: TickRowProps): React.JSX.Element {
  const palette = usePalette();
  const stacked = useWindowDimensions().fontScale >= singleColumnFontScale;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={[title, aside, detail].filter((part) => part !== undefined).join(". ")}
      accessibilityState={{ checked: ticked }}
      onPress={() => onChange(!ticked)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.box,
          { borderColor: ticked ? palette.accent : palette.muted },
          ticked && { backgroundColor: palette.accent },
        ]}
      >
        {ticked ? <View style={[styles.tick, { borderColor: palette.paper }]} /> : null}
      </View>
      <View style={styles.text}>
        <View style={[styles.titleLine, stacked && styles.stackedLine]}>
          <Type role="headlineBrief">{title}</Type>
          {aside === undefined ? null : (
            <Type role="byline" tone="muted">
              {aside}
            </Type>
          )}
        </View>
        {detail === undefined ? null : (
          <Type role="summary" tone="muted">
            {detail}
          </Type>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.m,
    minHeight: touchTarget,
    paddingVertical: space.s,
  },
  box: { width: 22, height: 22, marginTop: 2, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  tick: {
    width: 7,
    height: 12,
    marginTop: -3,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: "45deg" }],
  },
  text: { flex: 1, gap: space.xs },
  titleLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: space.s,
  },
  stackedLine: { flexDirection: "column", alignItems: "flex-start", gap: space.xs },
  pressed: { opacity: pressedOpacity },
});
