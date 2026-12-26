import type { ReactNode } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { pressedOpacity, space, touchTarget } from "../../tokens/Layout";
import { Type } from "../Type";
import type { SectionIndexEntry } from "./SectionIndex";

export type SectionIndexRowProps = {
  label: string;
  sections: (SectionIndexEntry & { drawing: ReactNode })[];
  onOpen: (sectionId: string) => void;
};

/** Room for a Section's name and what it holds, in points at the default text size. */
const narrowestEntry = 100;

/** On a wide page, the Sections next to each other, each with its drawing (docs/specs/019-one-wide-page.md, item 7). */
export function SectionIndexRow({ label, sections, onOpen }: SectionIndexRowProps): React.JSX.Element {
  const entryWidth = narrowestEntry * Math.max(useWindowDimensions().fontScale, 1);
  return (
    <View style={styles.index}>
      <Type role="sectionLabel" tone="accent" accessibilityRole="header">
        {label}
      </Type>
      <View style={styles.sections}>
        {sections.map((section) => (
          <Pressable
            key={section.id}
            accessibilityRole="link"
            accessibilityLabel={`${section.name}. ${section.detail}`}
            onPress={() => onOpen(section.id)}
            style={({ pressed }) => [styles.entry, { flexBasis: entryWidth }, pressed && styles.pressed]}
          >
            {section.drawing}
            <Type role="headlineBrief" style={styles.centred}>
              {section.name}
            </Type>
            <Type role="credit" tone="muted" style={styles.centred}>
              {section.detail}
            </Type>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  index: { gap: space.m },
  sections: { flexDirection: "row", flexWrap: "wrap", columnGap: space.s, rowGap: space.m },
  entry: { flexGrow: 1, alignItems: "center", gap: space.xs, minHeight: touchTarget },
  pressed: { opacity: pressedOpacity },
  centred: { textAlign: "center" },
});
