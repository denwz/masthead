import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { ledgerLabelWidth, pressedOpacity, singleColumnFontScale, space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { TextLink } from "../TextLink";
import { Type } from "../Type";

export type LedgerLine = {
  label: string;
  text: string;
  /** In the reader's own Paper, the way to the rule behind the line (spec 009, item 5). */
  change?: { label: string; onPress: () => void };
};

export type WhyLedgerProps = {
  heading: string;
  headline: string;
  lines: LedgerLine[];
  closing: string;
  /** The way on to the Paper's rules; absent when the Edition does not carry them. */
  rulesLink?: { label: string; onPress: () => void };
};

/**
 * Why a story is in the paper, as a ledger (docs/specs/008-why-is-this-here.md, decisions 5–7): one ruled row per
 * reason, its label beside its words, or above them at the largest text.
 */
export function WhyLedger({ heading, headline, lines, closing, rulesLink }: WhyLedgerProps): React.JSX.Element {
  const stacked = useWindowDimensions().fontScale >= singleColumnFontScale;
  return (
    <View style={styles.ledger}>
      <Type role="sectionTitle" accessibilityRole="header">
        {heading}
      </Type>
      <Type role="headlineBrief" tone="muted" style={styles.headline}>
        {headline}
      </Type>
      <Rule weight="double" tone="ink" />
      {lines.map((line) => {
        const words = (
          <>
            <Type role="byline" tone="muted" style={stacked ? undefined : styles.label}>
              {line.label}
            </Type>
            <View style={stacked ? undefined : styles.text}>
              <Type role="summary">{line.text}</Type>
              {line.change === undefined ? null : (
                <Type role="sectionLabel" tone="accent" style={styles.change}>
                  {line.change.label}
                </Type>
              )}
            </View>
          </>
        );
        const style = stacked ? styles.stackedRow : styles.row;
        const label = `${line.label}. ${line.text}`;
        return (
          <View key={line.label}>
            {line.change === undefined ? (
              <View accessible accessibilityLabel={label} style={style} testID="why-row">
                {words}
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityHint={line.change.label}
                onPress={line.change.onPress}
                style={({ pressed }) => [style, pressed && styles.pressed]}
                testID="why-row"
              >
                {words}
              </Pressable>
            )}
            <Rule />
          </View>
        );
      })}
      <Type role="summary" tone="muted" style={styles.closing}>
        {closing}
      </Type>
      {rulesLink === undefined ? null : <TextLink label={rulesLink.label} onPress={rulesLink.onPress} />}
    </View>
  );
}

const styles = StyleSheet.create({
  change: { marginTop: space.xs },
  pressed: { opacity: pressedOpacity },
  ledger: { paddingHorizontal: space.l, paddingTop: space.xl, paddingBottom: space.xxl },
  headline: { marginTop: space.s, marginBottom: space.l },
  row: { flexDirection: "row", alignItems: "baseline", gap: space.m, paddingVertical: space.m },
  stackedRow: { gap: space.xs, paddingVertical: space.m },
  label: { width: ledgerLabelWidth },
  text: { flex: 1 },
  closing: { marginTop: space.l, marginBottom: space.s },
});
