import { StyleSheet, View } from "react-native";

import { usePalette } from "../../tokens/Palette";
import { GameSquare, type GameSquareProps } from "./GameSquare";

export type GridSquare = GameSquareProps["square"];

/** The squares of a game of words, with its black ones. */
export function GameGrid({
  columns,
  squares,
  side,
  sizeScale,
  isAtFoot,
  onSquare,
}: {
  columns: number;
  /** Row by row. A black square is null. */
  squares: (GridSquare | null)[];
  side: number;
  sizeScale?: number;
  isAtFoot?: GameSquareProps["isAtFoot"];
  onSquare: (square: number) => void;
}): React.JSX.Element {
  const palette = usePalette();
  const rows = Array.from({ length: squares.length / columns }, (_, row) => row);
  return (
    <View style={[styles.grid, { borderColor: palette.muted }]}>
      {rows.map((row) => (
        <View key={row} style={styles.row}>
          {squares.slice(row * columns, (row + 1) * columns).map((square, column) => {
            const at = row * columns + column;
            return square === null ? (
              <View
                key={at}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[
                  styles.black,
                  { width: side, height: side, borderColor: palette.muted, backgroundColor: palette.rule },
                ]}
              />
            ) : (
              <GameSquare
                key={at}
                square={square}
                side={side}
                sizeScale={sizeScale}
                isAtFoot={isAtFoot}
                onPress={() => onSquare(at)}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { borderWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: "row" },
  black: { borderWidth: StyleSheet.hairlineWidth },
});
