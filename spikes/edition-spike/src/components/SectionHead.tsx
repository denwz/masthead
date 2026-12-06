import { StyleSheet, Text, View } from "react-native";

import { fonts, maxTextScale, space, typeScale, usePalette } from "@/design/Tokens";
import { Section } from "@/edition/Types";

export default function SectionHead({ section, paperName }: { section: Section; paperName: string }): React.JSX.Element {
  const palette = usePalette();

  return (
    <View style={styles.container} accessibilityRole="header">
      <View style={[styles.thickRule, { backgroundColor: palette.ink }]} />
      <View style={styles.folio}>
        <Text style={[styles.folioText, { color: palette.muted }]}>{paperName}</Text>
        <Text style={[styles.folioText, { color: palette.muted }]}>Page {section.page}</Text>
      </View>
      <Text style={[styles.title, { color: palette.accent }]} maxFontSizeMultiplier={maxTextScale.display}>{section.title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: space.xxl,
    paddingBottom: space.xs,
  },
  thickRule: {
    height: 3,
  },
  folio: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: space.xs,
  },
  folioText: {
    fontFamily: fonts.utility,
    fontSize: typeScale.caption,
    fontVariant: ["oldstyle-nums"],
  },
  title: {
    fontFamily: fonts.headlineBold,
    fontSize: typeScale.sectionTitle,
    paddingTop: space.s,
  },
});
