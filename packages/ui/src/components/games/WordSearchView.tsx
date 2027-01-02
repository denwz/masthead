import { StyleSheet, useWindowDimensions, View } from "react-native";

import { singleColumnFontScale, space, sudokuSquare } from "../../tokens/Layout";
import { typeRoles } from "../../tokens/TypeRoles";
import { Rule } from "../Rule";
import { TextLink } from "../TextLink";
import { Type } from "../Type";
import { GameGrid, type GridSquare } from "./GameGrid";

export type WordSearchViewProps = {
  /** The room between the paper's margins, in points. */
  width: number;
  title: string;
  /** Under the title: the rule of the game. */
  note: string;
  columns: number;
  /** Row by row. */
  squares: GridSquare[];
  /** The words to find; one that was found is struck through. */
  words: { word: string; isFound: boolean; accessibilityLabel: string }[];
  /** How to begin, that the answers are shown, or that it's done. Null while the reader plays. */
  current: string | null;
  action: { label: string; onPress: () => void } | null;
  onSquare: (square: number) => void;
};

/** Paper width from which the words stand beside the squares, in points. */
const wordsBesideFrom = 640;

/** The word search at the end of the paper: letters to tap, and the words to find (docs/specs/023-the-back-page.md). */
export function WordSearchView({
  width,
  title,
  note,
  columns,
  squares,
  words,
  current,
  action,
  onSquare,
}: WordSearchViewProps): React.JSX.Element {
  const { fontScale } = useWindowDimensions();
  const isBeside = width >= wordsBesideFrom && fontScale < singleColumnFontScale;
  const playWidth = isBeside ? (width - space.xl) / 2 : width;
  const { widest, narrowest } = sudokuSquare;
  const side = Math.max(narrowest, Math.min(widest, Math.floor(playWidth / columns)));
  const { lineHeight = side, maxScale = 1 } = typeRoles.squareLetter;
  const sizeScale = Math.min(1, side / (lineHeight * Math.min(fontScale, maxScale)));
  return (
    <View style={styles.wordSearch} testID="word-search">
      <Rule weight="double" tone="ink" />
      <Type role="sectionTitle" accessibilityRole="header">
        {title}
      </Type>
      <Type role="credit" tone="muted">
        {note}
      </Type>
      <View style={[styles.parts, isBeside && styles.beside]}>
        <View style={[styles.board, { width: playWidth }]}>
          <GameGrid columns={columns} squares={squares} side={side} sizeScale={sizeScale} onSquare={onSquare} />
        </View>
        <View style={[styles.controls, { width: playWidth }]}>
          <View style={styles.words}>
            {words.map(({ word, isFound, accessibilityLabel }) => (
              <Type
                key={word}
                role="summary"
                tone={isFound ? "muted" : "ink"}
                accessibilityLabel={accessibilityLabel}
                style={isFound && styles.found}
              >
                {word}
              </Type>
            ))}
          </View>
          {current === null ? null : (
            <View accessibilityLiveRegion="polite">
              <Type role="headlineBrief" style={styles.centred}>
                {current}
              </Type>
            </View>
          )}
          {action === null ? null : (
            <View style={styles.action}>
              <TextLink role="button" {...action} />
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wordSearch: { marginTop: space.xxl, gap: space.s },
  parts: { gap: space.l, marginTop: space.s },
  beside: { flexDirection: "row", gap: space.xl },
  board: { alignItems: "center" },
  controls: { alignItems: "center", gap: space.m },
  words: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space.l, rowGap: space.s },
  action: { flexDirection: "row" },
  found: { textDecorationLine: "line-through" },
  centred: { textAlign: "center" },
});
