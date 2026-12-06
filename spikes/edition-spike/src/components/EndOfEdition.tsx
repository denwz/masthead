import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { fonts, space, typeScale, usePalette } from "@/design/Tokens";

type EndOfEditionProps = {
  paperName: string;
  dateLine: string;
  storyCount: number;
  nextEdition: string;
};

/** The colophon: the paper ends here, and says so. */
export default function EndOfEdition({ paperName, dateLine, storyCount, nextEdition }: EndOfEditionProps): React.JSX.Element {
  const palette = usePalette();

  return (
    <View style={styles.container}>
      <View style={[styles.thickRule, { backgroundColor: palette.ink }]} />
      <View style={[styles.thinRule, { backgroundColor: palette.ink }]} />
      <Text style={[styles.mark, { color: palette.ink }]} accessibilityElementsHidden>
        ❧
      </Text>
      <Text style={[styles.title, { color: palette.ink }]} accessibilityRole="header">
        That’s the paper for today.
      </Text>
      <Text style={[styles.body, { color: palette.muted }]}>
        You’ve read {paperName} for {dateLine}: {storyCount} stories from your sources. The next edition
        arrives {nextEdition}.
      </Text>
      <Link href="/type-lab" style={[styles.spikeLink, { color: palette.accent }]}>
        Open the type lab (spike only)
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: space.xxl,
    paddingBottom: space.xxl * 2,
    alignItems: "center",
  },
  thickRule: {
    alignSelf: "stretch",
    height: 3,
  },
  thinRule: {
    alignSelf: "stretch",
    height: StyleSheet.hairlineWidth * 2,
    marginTop: 2,
  },
  mark: {
    fontFamily: fonts.body,
    fontSize: 28,
    marginTop: space.xxl,
  },
  title: {
    fontFamily: fonts.headlineBold,
    fontSize: typeScale.sectionTitle,
    textAlign: "center",
    marginTop: space.m,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: typeScale.body,
    lineHeight: 26,
    textAlign: "center",
    maxWidth: 420,
    marginTop: space.m,
  },
  spikeLink: {
    fontFamily: fonts.utility,
    fontSize: typeScale.utility,
    marginTop: space.xxl,
    paddingVertical: space.m,
  },
});
