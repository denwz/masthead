/// <reference path="../grain/png.d.ts" />
import { Image, StyleSheet } from "react-native";

import day from "../grain/day.png";
import night from "../grain/night.png";
import { nightEdition, usePalette } from "../tokens/Palette";

/** The grain of the paper: a small tile repeated behind what is printed on it (docs/specs/016-a-warmer-paper.md, item 14). */
export function PaperGrain(): React.JSX.Element {
  return (
    <Image
      testID="paper-grain"
      source={usePalette() === nightEdition ? night : day}
      resizeMode="repeat"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.grain}
    />
  );
}

const styles = StyleSheet.create({
  // The size too, or the tile keeps its own.
  grain: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
});
