import { StyleSheet, View } from "react-native";

import { pressedOpacity, space, touchTarget } from "../../tokens/Layout";
import { Type } from "../Type";
import type { SectionIndexEntry } from "./SectionIndex";
import { LinkPressable } from "../UnderPointer";

export type SectionIndexRowProps = {
  label: string;
  sections: SectionIndexEntry[];
  /** How wide the row is, in points, and how many Sections stand on one line of it. */
  width: number;
  perLine: number;
  onOpen: (sectionId: string) => void;
};

/** What a Section takes on such a row: at least so wide, for the line under its name, with so much room between two. */
export const sectionIndexEntry = { narrowest: 100, gap: space.s } as const;

/** On a wide page, the Sections next to each other, in columns (docs/specs/019-one-wide-page.md, item 7). */
export function SectionIndexRow({ label, sections, width, perLine, onOpen }: SectionIndexRowProps): React.JSX.Element {
  const entryWidth = Math.floor((width - (perLine - 1) * sectionIndexEntry.gap) / perLine);
  return (
    <View style={styles.index}>
      <Type role="sectionLabel" tone="accent" accessibilityRole="header">
        {label}
      </Type>
      <View style={styles.sections}>
        {sections.map((section) => (
          <LinkPressable
            underlines="headline"
            key={section.id}
            accessibilityRole="link"
            accessibilityLabel={`${section.name}. ${section.detail}`}
            onPress={() => onOpen(section.id)}
            style={({ pressed }) => [styles.entry, { width: entryWidth }, pressed && styles.pressed]}
          >
            <Type role="headlineBrief">{section.name}</Type>
            <Type role="credit" tone="muted">
              {section.detail}
            </Type>
          </LinkPressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  index: { gap: space.m },
  sections: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: sectionIndexEntry.gap,
    rowGap: space.m,
  },
  entry: { gap: space.xs, minHeight: touchTarget },
  pressed: { opacity: pressedOpacity },
});
