import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { crosswordSquare, pressedOpacity, singleColumnFontScale, space, touchTarget } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { typeRoles } from "../../tokens/TypeRoles";
import { Rule } from "../Rule";
import { TextLink } from "../TextLink";
import { Type } from "../Type";
import { LetterKeys } from "./LetterKeys";

/** A square for a letter. `isCurrent` is where the next letter goes, `isInWord` the word it belongs to. */
export type CrosswordSquare = {
  letter: string;
  number: number | null;
  isCurrent: boolean;
  isInWord: boolean;
  isWrong: boolean;
  accessibilityLabel: string;
};

export type CrosswordClue = { key: string; text: string; isCurrent: boolean };

export type CrosswordViewProps = {
  /** The room between the paper's margins, in points. */
  width: number;
  title: string;
  /** Under the title: who wrote the clues. */
  note: string;
  columns: number;
  /** Row by row. A black square is null. */
  squares: (CrosswordSquare | null)[];
  /** The clue of the word the reader is in, how to begin, or that the crossword is done. */
  current: string;
  /** What checking found. */
  checked: string | null;
  /** Only while a square is chosen: a reader who doesn't play never sees them. */
  keys: { deleteLabel: string; onLetter: (letter: string) => void; onDelete: () => void } | null;
  actions: { label: string; onPress: () => void }[];
  clues: { title: string; clues: CrosswordClue[] }[];
  /** The answers of the crossword before this one. */
  answersBefore: { title: string; lines: string[] } | null;
  onSquare: (square: number) => void;
  onClue: (key: string) => void;
};

/** Paper width from which the clues stand beside the squares, in points. */
const cluesBesideFrom = 560;

/** How many lines of a clue are kept free above the keys, so that they stay under the reader's finger. */
function linesKept(fontScale: number): number {
  return fontScale >= singleColumnFontScale ? 4 : 2;
}

function Square({
  square,
  side,
  onPress,
}: {
  square: CrosswordSquare;
  side: number;
  onPress: () => void;
}): React.JSX.Element {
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
        isInWord && { backgroundColor: palette.imageWash },
      ]}
    >
      {isCurrent ? <View style={[styles.current, { borderColor: palette.accent }]} /> : null}
      {number === null ? null : (
        <Type role="squareNumber" tone="muted" style={styles.number}>
          {number}
        </Type>
      )}
      <Type role="squareLetter">{letter}</Type>
      {isWrong ? (
        <View style={[styles.wrong, { width: side, backgroundColor: palette.ink }]} testID="wrong-letter" />
      ) : null}
    </Pressable>
  );
}

function Clue({ clue, onPress }: { clue: CrosswordClue; onPress: () => void }): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: clue.isCurrent }}
      onPress={onPress}
      style={({ pressed }) => [styles.clue, pressed && styles.pressed]}
    >
      <Type role="summary" tone={clue.isCurrent ? "accent" : "ink"}>
        {clue.text}
      </Type>
    </Pressable>
  );
}

/** The small crossword at the end of the paper: squares, keys of our own and the clues (docs/specs/023-the-back-page.md). */
export function CrosswordView({
  width,
  title,
  note,
  columns,
  squares,
  current,
  checked,
  keys,
  actions,
  clues,
  answersBefore,
  onSquare,
  onClue,
}: CrosswordViewProps): React.JSX.Element {
  const palette = usePalette();
  const { fontScale } = useWindowDimensions();
  const isBeside = width >= cluesBesideFrom && fontScale < singleColumnFontScale;
  const playWidth = isBeside ? (width - space.xl) / 2 : width;
  const { widest, narrowest } = crosswordSquare;
  const side = Math.max(narrowest, Math.min(widest, Math.floor(playWidth / columns)));
  const { lineHeight = 0, maxScale = 1 } = typeRoles.headlineBrief;
  const rows = Array.from({ length: squares.length / columns }, (_, row) => row);
  return (
    <View style={styles.crossword} testID="crossword">
      <Rule weight="double" tone="ink" />
      <Type role="sectionTitle" accessibilityRole="header">
        {title}
      </Type>
      <Type role="credit" tone="muted">
        {note}
      </Type>
      <View style={[styles.parts, isBeside && styles.beside]}>
        <View style={[styles.play, { width: playWidth }]}>
          <View style={[styles.grid, { borderColor: palette.muted }]}>
            {rows.map((row) => (
              <View key={row} style={styles.gridRow}>
                {squares.slice(row * columns, (row + 1) * columns).map((square, column) => {
                  const at = row * columns + column;
                  return square === null ? (
                    <View
                      key={at}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                      style={[
                        styles.square,
                        { width: side, height: side, borderColor: palette.muted, backgroundColor: palette.rule },
                      ]}
                    />
                  ) : (
                    <Square key={at} square={square} side={side} onPress={() => onSquare(at)} />
                  );
                })}
              </View>
            ))}
          </View>
          <View
            accessibilityLiveRegion="polite"
            style={[
              styles.currentClue,
              { minHeight: lineHeight * Math.min(fontScale, maxScale) * linesKept(fontScale) },
            ]}
          >
            <Type role="headlineBrief" style={styles.centred}>
              {current}
            </Type>
          </View>
          {keys === null ? null : <LetterKeys width={Math.min(playWidth, widest * columns + space.xxl)} {...keys} />}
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
        <View style={isBeside ? { width: playWidth } : undefined}>
          {clues.map((group) => (
            <View key={group.title} style={styles.group}>
              <Type role="sectionLabel" tone="accent" accessibilityRole="header">
                {group.title}
              </Type>
              {group.clues.map((clue) => (
                <Clue key={clue.key} clue={clue} onPress={() => onClue(clue.key)} />
              ))}
            </View>
          ))}
          {answersBefore === null ? null : (
            <View style={styles.group}>
              <Type role="sectionLabel" tone="accent" accessibilityRole="header">
                {answersBefore.title}
              </Type>
              {answersBefore.lines.map((line) => (
                <Type key={line} role="credit" tone="muted">
                  {line}
                </Type>
              ))}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  crossword: { marginTop: space.xxl, gap: space.s },
  parts: { gap: space.l, marginTop: space.s },
  beside: { flexDirection: "row", gap: space.xl },
  play: { alignItems: "center", gap: space.m },
  grid: { borderWidth: StyleSheet.hairlineWidth },
  gridRow: { flexDirection: "row" },
  square: { borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  current: { ...StyleSheet.absoluteFill, borderWidth: 3 },
  number: { position: "absolute", top: space.xs, left: space.xs },
  wrong: { position: "absolute", height: 2, transform: [{ rotate: "-45deg" }] },
  currentClue: { justifyContent: "center", alignSelf: "stretch" },
  centred: { textAlign: "center" },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space.xl },
  group: { gap: space.xs, marginBottom: space.l },
  clue: { minHeight: touchTarget, justifyContent: "center" },
  pressed: { opacity: pressedOpacity },
});
