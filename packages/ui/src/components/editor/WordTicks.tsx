import { Pressable, StyleSheet, View } from "react-native";

import { pressedOpacity, space, touchTarget } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { Type } from "../Type";

export type WordTicksProps = {
  /** `spoken` is what VoiceOver says for a label that is cut short. */
  options: readonly { id: string; label: string; spoken?: string }[];
  ticked: readonly string[];
  onChange: (ticked: string[]) => void;
};

/** Words to pick any number of, those picked in ink and underlined; a tick box each to VoiceOver. */
export function WordTicks({ options, ticked, onChange }: WordTicksProps): React.JSX.Element {
  const palette = usePalette();
  return (
    <View style={styles.words}>
      {options.map(({ id, label, spoken }) => {
        const isTicked = ticked.includes(id);
        return (
          <Pressable
            key={id}
            accessibilityRole="checkbox"
            accessibilityLabel={spoken ?? label}
            accessibilityState={{ checked: isTicked }}
            onPress={() => onChange(isTicked ? ticked.filter((other) => other !== id) : [...ticked, id])}
            style={({ pressed }) => [styles.word, pressed && styles.pressed]}
          >
            <Type role="headline" tone={isTicked ? "ink" : "muted"}>
              {label}
            </Type>
            <View style={[styles.underline, { backgroundColor: isTicked ? palette.accent : "transparent" }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  words: { flexDirection: "row", flexWrap: "wrap", columnGap: space.xl, rowGap: space.s },
  word: { minHeight: touchTarget, justifyContent: "center" },
  underline: { height: 2, marginTop: 2 },
  pressed: { opacity: pressedOpacity },
});
