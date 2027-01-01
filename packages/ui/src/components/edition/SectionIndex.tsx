import { StyleSheet, View } from "react-native";

import { pressedOpacity, space, touchTarget } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { Type } from "../Type";
import { LinkPressable } from "../UnderPointer";

export type SectionIndexEntry = {
  id: string;
  name: string;
  /** What the Section holds and where it is, such as "5 stories, page 2". */
  detail: string;
};

export type SectionIndexProps = {
  label: string;
  sections: SectionIndexEntry[];
  onOpen: (sectionId: string) => void;
};

export function SectionIndex({ label, sections, onOpen }: SectionIndexProps): React.JSX.Element {
  return (
    <View style={styles.index}>
      <Rule weight="double" tone="ink" />
      <Type role="sectionLabel" tone="accent" accessibilityRole="header" style={styles.label}>
        {label}
      </Type>
      {sections.map((section) => (
        <View key={section.id}>
          <LinkPressable
            underlines="headline"
            accessibilityRole="link"
            accessibilityLabel={`${section.name}. ${section.detail}`}
            onPress={() => onOpen(section.id)}
            style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
          >
            <Type role="headline">{section.name}</Type>
            <Type role="credit" tone="muted">
              {section.detail}
            </Type>
          </LinkPressable>
          <Rule />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  index: { marginTop: space.xl },
  label: { marginTop: space.m, marginBottom: space.xs },
  entry: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    columnGap: space.l,
    paddingVertical: space.m,
    minHeight: touchTarget,
  },
  pressed: { opacity: pressedOpacity },
});
