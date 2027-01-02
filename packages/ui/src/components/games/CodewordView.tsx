import { StyleSheet, useWindowDimensions, View } from "react-native";

import { singleColumnFontScale, space, sudokuSquare } from "../../tokens/Layout";
import { typeRoles } from "../../tokens/TypeRoles";
import { Rule } from "../Rule";
import { Type } from "../Type";
import { GameControls, type GameControlsProps } from "./GameControls";
import { GameGrid, type GridSquare } from "./GameGrid";
import { letterKeys } from "./GameKeys";

export type CodewordViewProps = {
  /** The room between the paper's margins, in points. */
  width: number;
  title: string;
  /** Under the title: the rule of the game. */
  note: string;
  columns: number;
  /** Row by row. A black square is null. */
  squares: (GridSquare | null)[];
  onSquare: (square: number) => void;
} & Pick<GameControlsProps, "current" | "checked" | "keys" | "actions">;

/** A letter shares its square with the number, so it is a little smaller than in the other games. */
const mostScale = 0.8;
/** The part of a number's line above the letter's: between its digits and the letter stays a little room. */
const numberShare = 0.7;

/** Paper width from which the keys stand beside the squares, in points. */
const keysBesideFrom = 640;

/** The codeword at the end of the paper: numbered squares and keys of our own (docs/specs/023-the-back-page.md). */
export function CodewordView({
  width,
  title,
  note,
  columns,
  squares,
  onSquare,
  ...controls
}: CodewordViewProps): React.JSX.Element {
  const { fontScale } = useWindowDimensions();
  const isBeside = width >= keysBesideFrom && fontScale < singleColumnFontScale;
  const playWidth = isBeside ? (width - space.xl) / 2 : width;
  const { widest, narrowest } = sudokuSquare;
  const side = Math.max(narrowest, Math.min(widest, Math.floor(playWidth / columns)));
  const { lineHeight = side, maxScale = 1 } = typeRoles.squareLetter;
  const { lineHeight: numberLine = 0 } = typeRoles.squareNumber;
  const textScale = Math.min(fontScale, maxScale);
  const sizeScale = Math.min(mostScale, (side / textScale - numberLine * numberShare) / lineHeight);
  return (
    <View style={styles.codeword} testID="codeword">
      <Rule weight="double" tone="ink" />
      <Type role="sectionTitle" accessibilityRole="header">
        {title}
      </Type>
      <Type role="credit" tone="muted">
        {note}
      </Type>
      <View style={[styles.parts, isBeside && styles.beside]}>
        <View style={[styles.board, { width: playWidth }]}>
          <GameGrid
            columns={columns}
            squares={squares}
            side={side}
            sizeScale={sizeScale}
            isAtFoot
            onSquare={onSquare}
          />
        </View>
        <GameControls width={playWidth} keysWidth={widest * columns} rows={letterKeys} {...controls} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  codeword: { marginTop: space.xxl, gap: space.s },
  parts: { gap: space.l, marginTop: space.s },
  beside: { flexDirection: "row", gap: space.xl },
  board: { alignItems: "center" },
});
