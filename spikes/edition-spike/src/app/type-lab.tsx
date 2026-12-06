import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { articleMeasure, fonts, space, typeScale, usePalette } from "@/design/Tokens";

/**
 * Spike-only screen: each block probes one typographic risk named in
 * docs/specs/000-m0-performance-spike.md, so it can be judged on a device
 * and compared with the SwiftUI reference.
 */

const sample =
  "The first scheduled train in four years left Halden Central a little late and very full. Most passengers were commuters who had spent the closure on replacement buses; a few had come simply to ride it, fifty-one years after the line first opened.";

const narrowSample =
  "Infrastructure commissioners recommended telecommunications improvements alongside the electrification programme.";

export default function TypeLabScreen(): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const label = [styles.label, { color: palette.accent }];
  const body = [styles.body, { color: palette.ink }];
  const note = [styles.note, { color: palette.muted }];

  return (
    <ScrollView
      style={{ backgroundColor: palette.paper }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + space.l, paddingBottom: insets.bottom + space.xxl }]}
    >
      <View style={styles.measure}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={12}>
          <Text style={[styles.back, { color: palette.ink }]}>Back to the paper</Text>
        </Pressable>
        <Text style={[styles.title, { color: palette.ink }]} accessibilityRole="header">
          Type lab
        </Text>

        <Text style={label}>Ragged right</Text>
        <Text style={body}>{sample}</Text>

        <Text style={label}>Justified, no hyphenation control on iOS</Text>
        <Text style={[body, styles.justified]}>{sample}</Text>

        <Text style={label}>Justified in a narrow column</Text>
        <View style={styles.narrow}>
          <Text style={[body, styles.justified]}>{narrowSample}</Text>
        </View>
        <Text style={note}>Watch for rivers of space: without hyphenation, narrow justified columns break badly.</Text>

        <Text style={label}>Small caps (fontVariant small-caps)</Text>
        <Text style={[body, styles.smallCaps]}>Northfield Ledger, Page 3</Text>
        <Text style={note}>If these render as full capitals or lowercase, the static font files lack the smcp feature.</Text>

        <Text style={label}>Oldstyle and lining figures</Text>
        <Text style={[body, styles.oldstyle]}>Oldstyle: 1908, 2026, 41,000 trees, 07:00</Text>
        <Text style={[body, styles.lining]}>Lining: 1908, 2026, 41,000 trees, 07:00</Text>

        <Text style={label}>Ligatures</Text>
        <Text style={body}>office, fifty, flood, affluent, offline, shuffle</Text>

        <Text style={label}>Drop cap, inline approximation</Text>
        <Text style={body}>
          <Text style={[styles.dropCapInline, { color: palette.ink }]}>F</Text>
          or most of the past decade, each town on the Varne estuary has fought the water alone. Kesterby raised its
          harbour wall; Ollmouth bought pumps; the smaller villages upstream mostly hoped.
        </Text>
        <Text style={note}>An inline large letter pushes the first line down; a true two-line drop cap needs text wrapping RN does not offer.</Text>

        <Text style={label}>Headline weights, Newsreader</Text>
        <Text style={[styles.headlineSemi, { color: palette.ink }]}>Rail link reopens after four-year rebuild</Text>
        <Text style={[styles.headlineBold, { color: palette.ink }]}>Rail link reopens after four-year rebuild</Text>

        <Text style={label}>Masthead, UnifrakturMaguntia</Text>
        <Text style={[styles.masthead, { color: palette.ink }]}>The Morning Ledger</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: "center",
  },
  measure: {
    width: "100%",
    maxWidth: articleMeasure,
    paddingHorizontal: space.l,
  },
  back: {
    fontFamily: fonts.utility,
    fontSize: typeScale.utility,
    paddingVertical: space.s,
  },
  title: {
    fontFamily: fonts.headlineBold,
    fontSize: typeScale.lead,
    marginBottom: space.l,
  },
  label: {
    fontFamily: fonts.utilityStrong,
    fontSize: typeScale.utility,
    marginTop: space.xl,
    marginBottom: space.s,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: typeScale.body,
    lineHeight: 27,
  },
  note: {
    fontFamily: fonts.bodyItalic,
    fontSize: typeScale.caption + 1,
    lineHeight: 18,
    marginTop: space.xs,
  },
  justified: {
    textAlign: "justify",
  },
  narrow: {
    width: 150,
  },
  smallCaps: {
    fontVariant: ["small-caps"],
  },
  oldstyle: {
    fontVariant: ["oldstyle-nums"],
  },
  lining: {
    fontVariant: ["lining-nums"],
  },
  dropCapInline: {
    fontFamily: fonts.headlineBold,
    fontSize: 44,
  },
  headlineSemi: {
    fontFamily: fonts.headline,
    fontSize: typeScale.lead,
    lineHeight: 36,
  },
  headlineBold: {
    fontFamily: fonts.headlineBold,
    fontSize: typeScale.lead,
    lineHeight: 36,
    marginTop: space.s,
  },
  masthead: {
    fontFamily: fonts.masthead,
    fontSize: typeScale.masthead,
  },
});
