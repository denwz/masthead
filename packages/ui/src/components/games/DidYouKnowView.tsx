import { StyleSheet, View } from "react-native";

import { articleMeasure, space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { TextLink } from "../TextLink";
import { Type } from "../Type";

export type DidYouKnowViewProps = {
  /** Above the title: "Did you know". */
  label: string;
  title: string;
  text: string;
  /** Why this fact is here, such as "For everybody, today". */
  reason: string;
  /** Who wrote it, ending in the page it was written from. */
  writtenBy: string;
  source: { label: string; onPress: () => void };
  report: { label: string; onPress: () => void };
  /** Said when the source or the email didn't open. */
  problem: string | null;
};

/** The last nice thing in the paper: one fact, set large like a quote (docs/specs/023-the-back-page.md). */
export function DidYouKnowView({
  label,
  title,
  text,
  reason,
  writtenBy,
  source,
  report,
  problem,
}: DidYouKnowViewProps): React.JSX.Element {
  return (
    <View style={styles.fact} testID="did-you-know">
      <Rule weight="double" tone="ink" />
      <Type role="sectionLabel" tone="accent" accessibilityRole="header" style={styles.label}>
        {label}
      </Type>
      <View style={styles.words}>
        <Type role="sectionTitle">{title}</Type>
        <Type role="standfirst">{text}</Type>
        <Type role="credit" tone="muted" style={styles.reason}>
          {reason}
        </Type>
        <Type role="credit" tone="muted">
          {writtenBy}
        </Type>
        <View style={styles.links}>
          <TextLink {...source} />
          <TextLink {...report} />
        </View>
        <View accessibilityLiveRegion="polite">{problem === null ? null : <Type role="credit">{problem}</Type>}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fact: { marginTop: space.xxl },
  label: { marginTop: space.m },
  words: { maxWidth: articleMeasure, gap: space.s, marginTop: space.s },
  reason: { marginTop: space.s },
  links: { flexDirection: "row", flexWrap: "wrap", columnGap: space.xl },
});
