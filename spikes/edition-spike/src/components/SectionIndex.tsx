import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, space, typeScale, usePalette } from "@/design/Tokens";
import { Section } from "@/edition/Types";

type SectionIndexProps = {
  sections: Section[];
  onOpenSection: (section: Section) => void;
};

/** "Inside today": the front page's table of contents, with page numbers. */
export default function SectionIndex({ sections, onOpenSection }: SectionIndexProps): React.JSX.Element {
  const palette = usePalette();

  return (
    <View style={[styles.container, { borderColor: palette.ink }]}>
      <Text style={[styles.heading, { color: palette.ink }]} accessibilityRole="header">
        Inside today
      </Text>
      {sections.map((section) => (
        <Pressable
          key={section.id}
          onPress={() => onOpenSection(section)}
          accessibilityRole="button"
          accessibilityLabel={`${section.title}, page ${section.page}`}
          style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
        >
          <Text style={[styles.entryTitle, { color: palette.ink }]}>{section.title}</Text>
          <View style={[styles.leader, { borderColor: palette.rule }]} />
          <Text style={[styles.entryPage, { color: palette.muted }]}>{section.page}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: space.m,
    marginTop: space.s,
  },
  heading: {
    fontFamily: fonts.standfirst,
    fontSize: typeScale.standfirst,
    marginBottom: space.xs,
  },
  entry: {
    flexDirection: "row",
    alignItems: "flex-end",
    minHeight: 44,
    paddingVertical: space.s,
  },
  pressed: {
    opacity: 0.6,
  },
  entryTitle: {
    fontFamily: fonts.headline,
    fontSize: typeScale.brief,
  },
  leader: {
    flex: 1,
    borderBottomWidth: 1,
    marginHorizontal: space.s,
    marginBottom: 5,
  },
  entryPage: {
    fontFamily: fonts.utility,
    fontSize: typeScale.utility,
    fontVariant: ["oldstyle-nums"],
  },
});
