import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { TextLink } from "../TextLink";
import { Type } from "../Type";
import { type GameKeyActions, GameKeys } from "./GameKeys";

export type GameControlsProps = {
  width: number;
  /** The widest the keys may be. */
  keysWidth: number;
  /** The keys, row by row. */
  rows: readonly string[];
  /** How to begin, that the answers are shown, or that it's done. Null while the reader plays. */
  current: string | null;
  /** What checking found. */
  checked: string | null;
  /** Only while a square is chosen: a reader who doesn't play never sees them. */
  keys: GameKeyActions | null;
  actions: { label: string; onPress: () => void }[];
};

/** What stands under or beside the squares of a game without clues. */
export function GameControls({
  width,
  keysWidth,
  rows,
  current,
  checked,
  keys,
  actions,
}: GameControlsProps): React.JSX.Element {
  return (
    <View style={[styles.controls, { width }]}>
      {current === null ? null : (
        <View accessibilityLiveRegion="polite">
          <Type role="headlineBrief" style={styles.centred}>
            {current}
          </Type>
        </View>
      )}
      {keys === null ? null : <GameKeys rows={rows} width={Math.min(width, keysWidth)} {...keys} />}
      <View accessibilityLiveRegion="polite">
        {checked === null ? null : (
          <Type role="summary" style={styles.centred}>
            {checked}
          </Type>
        )}
      </View>
      <View style={styles.actions}>
        {actions.map((action) => (
          <TextLink key={action.label} role="button" {...action} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { alignItems: "center", gap: space.m },
  centred: { textAlign: "center" },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space.xl },
});
