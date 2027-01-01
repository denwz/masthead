import { Pressable, StyleSheet, View } from "react-native";

import { keyGap, pressedOpacity, touchTarget } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { Type } from "../Type";

const keyRows = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const mostInARow = 10;

/** Next to the square letters, a key's is a little smaller, so that ten fit in a row on the smallest iPhone. */
const keyLetterScale = 0.75;

export type LetterKeysProps = {
  width: number;
  deleteLabel: string;
  onLetter: (letter: string) => void;
  onDelete: () => void;
};

/** Letter keys of our own under a game: the phone's keyboard would cover the squares. */
export function LetterKeys({ width, deleteLabel, onLetter, onDelete }: LetterKeysProps): React.JSX.Element {
  const border = { borderColor: usePalette().rule };
  const keyWidth = (width - (mostInARow - 1) * keyGap) / mostInARow;
  return (
    <View style={[styles.keys, { width }]}>
      {keyRows.map((row, index) => (
        <View key={row} style={styles.row}>
          {[...row].map((letter) => (
            <Pressable
              key={letter}
              accessibilityRole="button"
              accessibilityLabel={letter}
              onPress={() => onLetter(letter)}
              style={({ pressed }) => [styles.key, border, { width: keyWidth }, pressed && styles.pressed]}
            >
              <Type role="squareLetter" sizeScale={keyLetterScale}>
                {letter}
              </Type>
            </Pressable>
          ))}
          {index === keyRows.length - 1 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={deleteLabel}
              onPress={onDelete}
              style={({ pressed }) => [styles.key, styles.wide, border, pressed && styles.pressed]}
            >
              <Type role="sectionLabel" numberOfLines={1} adjustsFontSizeToFit>
                {deleteLabel}
              </Type>
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  keys: { gap: keyGap },
  row: { flexDirection: "row", justifyContent: "center", gap: keyGap },
  key: {
    height: touchTarget,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  wide: { flex: 1 },
  pressed: { opacity: pressedOpacity },
});
