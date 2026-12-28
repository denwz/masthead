import type { ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";

import { singleColumnFontScale, space } from "../../tokens/Layout";

export type WithDrawingProps = {
  drawing: ReactNode;
  /** Where the drawing goes when the text is too large to stand beside it. */
  stackedAlign?: "flex-start" | "center";
  children: ReactNode;
};

/** A drawing beside its words, or above them at the largest text sizes. VoiceOver skips the drawing. */
export function WithDrawing({ drawing, stackedAlign = "center", children }: WithDrawingProps): React.JSX.Element {
  const stacked = useWindowDimensions().fontScale >= singleColumnFontScale;
  return (
    <View style={stacked ? styles.stack : styles.row}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={stacked && { alignSelf: stackedAlign }}
      >
        {drawing}
      </View>
      <View style={!stacked && styles.words}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.m },
  stack: { gap: space.s },
  words: { flex: 1 },
});
