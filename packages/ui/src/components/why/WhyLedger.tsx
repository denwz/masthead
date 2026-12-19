import { StyleSheet, useWindowDimensions, View } from "react-native";

import { ledgerLabelWidth, singleColumnFontScale, space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { TextLink } from "../TextLink";
import { Type } from "../Type";

export type LedgerLine = { label: string; text: string };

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
      <Rule weight="heavy" tone="ink" />
      {lines.map((line) => (
        <View key={line.label}>
          <View
            accessible
            accessibilityLabel={`${line.label}. ${line.text}`}
            style={stacked ? styles.stackedRow : styles.row}
            testID="why-row"
          >
            <Type role="byline" tone="muted" style={stacked ? undefined : styles.label}>
              {line.label}
            </Type>
            <Type role="summary" style={stacked ? undefined : styles.text}>
              {line.text}
            </Type>
          </View>
          <Rule />
        </View>
      ))}
      <Type role="summary" tone="muted" style={styles.closing}>
        {closing}
      </Type>
      {rulesLink === undefined ? null : <TextLink label={rulesLink.label} onPress={rulesLink.onPress} />}
    </View>
  );
}

const styles = StyleSheet.create({
  ledger: { paddingHorizontal: space.l, paddingTop: space.xl, paddingBottom: space.xxl },
  headline: { marginTop: space.s, marginBottom: space.l },
  row: { flexDirection: "row", alignItems: "baseline", gap: space.m, paddingVertical: space.m },
  stackedRow: { gap: space.xs, paddingVertical: space.m },
  label: { width: ledgerLabelWidth },
  text: { flex: 1 },
  closing: { marginTop: space.l, marginBottom: space.s },
});
