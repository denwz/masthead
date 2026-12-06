import { StyleSheet, Text, View } from "react-native";

import { fonts, space, typeScale, usePalette } from "@/design/Tokens";

type MastheadProps = {
  paperName: string;
  dateLine: string;
  issue: string;
  isWide: boolean;
};

export default function Masthead({ paperName, dateLine, issue, isWide }: MastheadProps): React.JSX.Element {
  const palette = usePalette();

  return (
    <View style={styles.container} accessibilityRole="header">
      <Text
        style={[
          styles.name,
          { color: palette.ink, fontSize: isWide ? typeScale.mastheadTablet : typeScale.masthead },
        ]}
        maxFontSizeMultiplier={1.2}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        numberOfLines={1}
      >
        {paperName}
      </Text>
      <View style={[styles.thickRule, { backgroundColor: palette.ink }]} />
      <View style={styles.dateRow}>
        <Text style={[styles.dateText, { color: palette.ink }]}>{dateLine}</Text>
        <Text style={[styles.dateText, { color: palette.muted }]}>{issue}</Text>
      </View>
      <View style={[styles.thinRule, { backgroundColor: palette.ink }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: space.l,
    paddingBottom: space.l,
  },
  name: {
    fontFamily: fonts.masthead,
    textAlign: "center",
    paddingBottom: space.s,
  },
  thickRule: {
    height: 3,
  },
  thinRule: {
    height: StyleSheet.hairlineWidth * 2,
  },
  dateRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: space.l,
    justifyContent: "space-between",
    paddingVertical: space.s,
  },
  dateText: {
    fontFamily: fonts.utility,
    fontSize: typeScale.utility,
    fontVariant: ["oldstyle-nums"],
  },
});
