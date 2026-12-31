import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { TextLink } from "../TextLink";
import { Type } from "../Type";

export type PaperRulesSection = {
  name: string;
  /** "Up to 6 stories". */
  budget: string;
  /** The Section's sources by name, as one line. */
  sources: string;
};

export type PaperRulesViewProps = {
  title: string;
  subtitle: string;
  sections: PaperRulesSection[];
  sharedHeading: string;
  shared: string[];
  closing: string;
};

/** The Paper's rules as an Edition was printed with them (docs/specs/008-why-is-this-here.md, item 4). It ends. */
export function PaperRulesView({
  title,
  subtitle,
  sections,
  sharedHeading,
  shared,
  closing,
}: PaperRulesViewProps): React.JSX.Element {
  return (
    <View style={styles.page}>
      <Type role="sectionTitle" accessibilityRole="header" style={styles.title}>
        {title}
      </Type>
      <Type role="summary" tone="muted">
        {subtitle}
      </Type>
      {sections.map((section) => (
        <View key={section.name} style={styles.block}>
          <Rule weight="double" tone="ink" />
          <View style={styles.head} accessible accessibilityLabel={`${section.name}. ${section.budget}`}>
            <Type role="headline">{section.name}</Type>
            <Type role="dateline" tone="muted">
              {section.budget}
            </Type>
          </View>
          <Type role="summary">{section.sources}</Type>
        </View>
      ))}
      <View style={styles.block}>
        <Rule weight="double" tone="ink" />
        <Type role="headline" accessibilityRole="header" style={styles.head}>
          {sharedHeading}
        </Type>
        <View style={styles.shared}>
          {shared.map((line) => (
            <Type key={line} role="summary">
              {line}
            </Type>
          ))}
        </View>
      </View>
      <Type role="summary" tone="muted" style={styles.closing}>
        {closing}
      </Type>
    </View>
  );
}

/** "Close", above the rules' scroll so it stays in reach. */
export function PaperRulesClose({ label, onPress }: { label: string; onPress: () => void }): React.JSX.Element {
  return (
    <View style={styles.close}>
      <TextLink label={label} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space.l, paddingBottom: space.xxl },
  title: { marginTop: space.s, marginBottom: space.s },
  block: { marginTop: space.xl, gap: space.s },
  head: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    columnGap: space.m,
    marginTop: space.s,
  },
  shared: { gap: space.m },
  closing: { marginTop: space.xl },
  close: { paddingHorizontal: space.l, paddingTop: space.s },
});
