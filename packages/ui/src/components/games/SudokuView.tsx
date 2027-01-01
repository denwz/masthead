import { StyleSheet, useWindowDimensions, View } from "react-native";

import { singleColumnFontScale, space, sudokuSquare } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { typeRoles } from "../../tokens/TypeRoles";
import { Rule } from "../Rule";
import { TextLink } from "../TextLink";
import { Type } from "../Type";
import { digitKeys, type GameKeyActions, GameKeys } from "./GameKeys";
import { GameSquare } from "./GameSquare";

export type SudokuSquare = {
  /** A digit, or a space. */
  digit: string;
  /** Printed digits are bold, the reader's own are in italics. */
  isPrinted: boolean;
  isCurrent: boolean;
  /** In the row, column or block of the chosen square. */
  isShared: boolean;
  isWrong: boolean;
  accessibilityLabel: string;
};

export type SudokuViewProps = {
  /** The room between the paper's margins, in points. */
  width: number;
  title: string;
  /** Under the title: the rule of the game. */
  note: string;
  /** Row by row, 81 of them. */
  squares: SudokuSquare[];
  /** How to begin, that the answers are shown, or that it's done. Null while the reader plays. */
  current: string | null;
  /** What checking found. */
  checked: string | null;
  /** Only while a square is chosen: a reader who doesn't play never sees them. */
  keys: GameKeyActions | null;
  actions: { label: string; onPress: () => void }[];
  onSquare: (square: number) => void;
};

const size = 9;
const block = 3;
const blockLine = 2;

/** Paper width from which the keys stand beside the squares, in points. */
const keysBesideFrom = 640;

/** The lines around the blocks, over the squares, so that VoiceOver still reads those row by row. */
function BlockLines({ side }: { side: number }): React.JSX.Element {
  const { ink } = usePalette();
  const length = side * size;
  return (
    <View style={[StyleSheet.absoluteFill, styles.untouched]}>
      {Array.from({ length: size / block + 1 }, (_, line) => line * block * side - blockLine / 2).map((offset) => (
        <View key={offset} style={StyleSheet.absoluteFill}>
          <View style={[styles.line, { top: offset, width: length, height: blockLine, backgroundColor: ink }]} />
          <View style={[styles.line, { left: offset, width: blockLine, height: length, backgroundColor: ink }]} />
        </View>
      ))}
    </View>
  );
}

/** The sudoku at the end of the paper: squares and nine keys of our own (docs/specs/023-the-back-page.md). */
export function SudokuView({
  width,
  title,
  note,
  squares,
  current,
  checked,
  keys,
  actions,
  onSquare,
}: SudokuViewProps): React.JSX.Element {
  const { fontScale } = useWindowDimensions();
  const isBeside = width >= keysBesideFrom && fontScale < singleColumnFontScale;
  const playWidth = isBeside ? (width - space.xl) / 2 : width;
  const { widest, narrowest } = sudokuSquare;
  const side = Math.max(narrowest, Math.min(widest, Math.floor(playWidth / size)));
  const { lineHeight = side, maxScale = 1 } = typeRoles.squareLetter;
  const sizeScale = Math.min(1, side / (lineHeight * Math.min(fontScale, maxScale)));
  return (
    <View style={styles.sudoku} testID="sudoku">
      <Rule weight="double" tone="ink" />
      <Type role="sectionTitle" accessibilityRole="header">
        {title}
      </Type>
      <Type role="credit" tone="muted">
        {note}
      </Type>
      <View style={[styles.parts, isBeside && styles.beside]}>
        <View style={[styles.board, { width: playWidth }]}>
          <View>
            {Array.from({ length: size }, (_, row) => (
              <View key={row} style={styles.row}>
                {squares.slice(row * size, (row + 1) * size).map((square, column) => {
                  const { digit, isPrinted, isShared, ...shown } = square;
                  return (
                    <GameSquare
                      key={column}
                      square={{ ...shown, letter: digit, number: null, isInWord: isShared }}
                      side={side}
                      role={isPrinted ? "squareLetter" : "squareOwn"}
                      sizeScale={sizeScale}
                      onPress={() => onSquare(row * size + column)}
                    />
                  );
                })}
              </View>
            ))}
            <BlockLines side={side} />
          </View>
        </View>
        <View style={[styles.play, { width: playWidth }]}>
          {current === null ? null : (
            <View accessibilityLiveRegion="polite">
              <Type role="headlineBrief" style={styles.centred}>
                {current}
              </Type>
            </View>
          )}
          {keys === null ? null : <GameKeys rows={digitKeys} width={Math.min(playWidth, widest * size)} {...keys} />}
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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sudoku: { marginTop: space.xxl, gap: space.s },
  parts: { gap: space.l, marginTop: space.s },
  beside: { flexDirection: "row", gap: space.xl },
  board: { alignItems: "center" },
  row: { flexDirection: "row" },
  untouched: { pointerEvents: "none" },
  line: { position: "absolute" },
  play: { alignItems: "center", gap: space.m },
  centred: { textAlign: "center" },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space.xl },
});
