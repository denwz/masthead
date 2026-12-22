import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { pressedOpacity, singleColumnFontScale, space, touchTarget } from "../../tokens/Layout";
import { ChoiceWord } from "../ChoiceWord";
import { Type } from "../Type";

export type WordSwitchProps = {
  label: string;
  on: boolean;
  onWord: string;
  offWord: string;
  onChange: (on: boolean) => void;
};

/**
 * A switch set in words, the chosen one in ink and underlined (docs/specs/011-morning-notification.md,
 * decision 5). The whole row takes the tap, because the words are small, and VoiceOver reads one switch.
 */
export function WordSwitch({ label, on, onWord, offWord, onChange }: WordSwitchProps): React.JSX.Element {
  const { fontScale } = useWindowDimensions();
  const isStacked = fontScale >= singleColumnFontScale;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={() => onChange(!on)}
      style={({ pressed }) => [styles.row, isStacked && styles.stacked, pressed && styles.pressed]}
    >
      <Type role="headlineBrief" style={isStacked ? undefined : styles.label}>
        {label}
      </Type>
      <View style={styles.words}>
        <ChoiceWord word={offWord} chosen={!on} />
        <ChoiceWord word={onWord} chosen={on} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: touchTarget },
  stacked: { flexDirection: "column", alignItems: "flex-start", gap: space.s, paddingBottom: space.s },
  label: { flex: 1 },
  words: { flexDirection: "row", columnGap: space.l },
  pressed: { opacity: pressedOpacity },
});
