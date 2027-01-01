import { Pressable, StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import type { TypeRoleName } from "../../tokens/TypeRoles";
import { Type } from "../Type";

export type GameSquareProps = {
  /** `isCurrent` is where the next letter or digit goes, `isInWord` the squares it belongs with. */
  square: {
    letter: string;
    number: number | null;
    isCurrent: boolean;
    isInWord: boolean;
    isWrong: boolean;
    accessibilityLabel: string;
  };
  side: number;
  /** How the letter or digit is set. */
  role?: TypeRoleName;
  /** Sets it smaller, in a square too small for its size. */
  sizeScale?: number;
  /** In a game with a number on every square: sets the letter at the foot, clear of it. */
  isAtFoot?: boolean;
  onPress: () => void;
};

/** A square to fill in, in a game at the end of the paper (docs/specs/023-the-back-page.md). */
export function GameSquare({
  square,
  side,
  role = "squareLetter",
  sizeScale,
  isAtFoot = false,
  onPress,
}: GameSquareProps): React.JSX.Element {
  const palette = usePalette();
  const { letter, number, isCurrent, isInWord, isWrong, accessibilityLabel } = square;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isCurrent }}
      onPress={onPress}
      style={[
        styles.square,
        { width: side, height: side, borderColor: palette.muted },
        isAtFoot && styles.atFoot,
        isInWord && { backgroundColor: palette.imageWash },
      ]}
    >
      {isCurrent ? <View style={[styles.current, { borderColor: palette.accent }]} /> : null}
      {number === null ? null : (
        <Type role="squareNumber" tone="muted" style={isAtFoot ? styles.numberAbove : styles.number}>
          {number}
        </Type>
      )}
      <Type role={role} sizeScale={sizeScale}>
        {letter}
      </Type>
      {isWrong ? (
        <View style={[styles.wrong, { width: side, backgroundColor: palette.ink }]} testID="wrong-letter" />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  square: { borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  current: { ...StyleSheet.absoluteFill, borderWidth: 3 },
  atFoot: { justifyContent: "flex-end" },
  numberAbove: { position: "absolute", top: 1, left: space.xs },
  number: { position: "absolute", top: space.xs, left: space.xs },
  wrong: { position: "absolute", top: "50%", marginTop: -1, height: 2, transform: [{ rotate: "-45deg" }] },
});
