import { StyleSheet, View } from "react-native";

import { usePalette } from "../tokens/Palette";
import { Type } from "./Type";

/** One word of a choice set in words: in ink and underlined when chosen, muted otherwise (spec 009, decision 7). */
export function ChoiceWord({ word, chosen }: { word: string; chosen: boolean }): React.JSX.Element {
  const palette = usePalette();
  return (
    <View>
      <Type role="byline" tone={chosen ? "ink" : "muted"}>
        {word}
      </Type>
      <View style={[styles.underline, { backgroundColor: chosen ? palette.ink : "transparent" }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  underline: { height: 2, marginTop: 2 },
});
