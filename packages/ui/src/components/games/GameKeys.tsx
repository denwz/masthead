import { Pressable, StyleSheet, View } from "react-native";

import { keyGap, pressedOpacity, touchTarget } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { Type } from "../Type";

/** Each game's own keys, row by row. */
export const letterKeys = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
export const digitKeys = ["12345", "6789"];

/** Next to the square letters, a key's is a little smaller, so that ten fit in a row on the smallest iPhone. */
const keyLetterScale = 0.75;

/** What a game's keys do, while a square is chosen. */
export type GameKeyActions = {
  deleteLabel: string;
  /** Keys that stand in the squares already, set lighter, and what VoiceOver says of them. */
  used?: { keys: string; label: (key: string) => string };
  onKey: (key: string) => void;
  onDelete: () => void;
};

/** Keys of our own under a game: the phone's keyboard would cover the squares. */
export function GameKeys({
  rows,
  width,
  deleteLabel,
  used,
  onKey,
  onDelete,
}: GameKeyActions & { rows: readonly string[]; width: number }): React.JSX.Element {
  const border = { borderColor: usePalette().rule };
  const mostInARow = Math.max(...rows.map((row) => row.length));
  const keyWidth = (width - (mostInARow - 1) * keyGap) / mostInARow;
  return (
    <View style={[styles.keys, { width }]}>
      {rows.map((row, index) => (
        <View key={row} style={styles.row}>
          {[...row].map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={used?.keys.includes(key) ? used.label(key) : key}
              onPress={() => onKey(key)}
              style={({ pressed }) => [styles.key, border, { width: keyWidth }, pressed && styles.pressed]}
            >
              <Type role="squareLetter" sizeScale={keyLetterScale} tone={used?.keys.includes(key) ? "muted" : "ink"}>
                {key}
              </Type>
            </Pressable>
          ))}
          {index === rows.length - 1 ? (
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
