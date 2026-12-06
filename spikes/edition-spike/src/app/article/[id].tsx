import { Image } from "expo-image";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { articleMeasure, fonts, maxTextScale, space, typeScale, usePalette } from "@/design/Tokens";
import { findStory, imageUri, sampleEdition } from "@/edition/SampleEdition";
import { finishArticleTiming, TapTiming } from "@/spike/TapTimer";

export default function ArticleScreen(): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = findStory(id);
  const section = sampleEdition.sections.find((candidate) => candidate.id === story?.sectionId);
  const [timing, setTiming] = useState<TapTiming | null>(null);

  const backToPaper = (
    <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel={`Back to ${sampleEdition.paperName}`}
      hitSlop={12}
      style={({ pressed }) => [styles.back, pressed && styles.pressed]}
    >
      <Text style={[styles.backText, { color: palette.ink }]} maxFontSizeMultiplier={1.4}>
        {sampleEdition.paperName}
      </Text>
    </Pressable>
  );

  if (!story) {
    return (
      <View style={[styles.screen, { backgroundColor: palette.paper, paddingTop: insets.top }]}>
        {backToPaper}
        <Text style={[styles.missing, { color: palette.ink }]}>
          This story isn’t in today’s edition any more.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      onLayout={() => finishArticleTiming(setTiming)}
      style={[styles.screen, { backgroundColor: palette.paper }]}
      contentContainerStyle={[styles.content, { paddingTop: insets.top, paddingBottom: insets.bottom + space.xxl }]}
    >
      <View style={styles.measure}>
        {backToPaper}
        {timing ? (
          <Text style={[styles.timing, { color: palette.muted }]}>
            Tap to article {Math.round(timing.totalMs)} ms
            {timing.fromTouch ? ` (touch reached JS after ${Math.round(timing.deliveryMs)} ms)` : " (from JS press, touch clock unavailable)"}
            {`. Median of ${timing.count}: ${Math.round(timing.medianMs)} ms`}
          </Text>
        ) : null}
        <View style={[styles.thinRule, { backgroundColor: palette.ink }]} />
        {section ? <Text style={[styles.section, { color: palette.accent }]}>{section.title}</Text> : null}
        <Text
          style={[styles.headline, { color: palette.ink }]}
          accessibilityRole="header"
          maxFontSizeMultiplier={maxTextScale.display}
        >
          {story.headline}
        </Text>
        <Text style={[styles.standfirst, { color: palette.ink }]} maxFontSizeMultiplier={maxTextScale.headline}>{story.standfirst}</Text>
        <Text style={[styles.byline, { color: palette.muted }]}>
          By {story.byline}, <Text style={{ color: palette.accent }}>{story.source}</Text>
        </Text>
      </View>

      {story.image ? (
        <View style={styles.figure}>
          <Link.AppleZoomTarget>
            <Image
              source={imageUri(story.image.seed, 1200, 800)}
              style={StyleSheet.flatten([styles.image, { backgroundColor: palette.imageWash }])}
              contentFit="cover"
              accessibilityIgnoresInvertColors
            />
          </Link.AppleZoomTarget>
          <Text style={[styles.caption, styles.measure, { color: palette.muted }]}>
            {story.image.caption} {story.image.credit}
          </Text>
        </View>
      ) : null}

      <View style={styles.measure}>
        {story.body ? (
          story.body.map((paragraph, index) => (
            <Text key={index} style={[styles.paragraph, { color: palette.ink }]}>
              {paragraph}
            </Text>
          ))
        ) : (
          <View style={[styles.continues, { borderColor: palette.rule }]}>
            <Text style={[styles.continuesText, { color: palette.muted }]}>
              The full story is published by {story.source}. In the real app this opens their page.
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    alignItems: "center",
  },
  measure: {
    width: "100%",
    maxWidth: articleMeasure,
    paddingHorizontal: space.l,
  },
  back: {
    alignSelf: "center",
    paddingVertical: space.m,
  },
  pressed: {
    opacity: 0.6,
  },
  backText: {
    fontFamily: fonts.masthead,
    fontSize: 24,
  },
  timing: {
    fontFamily: fonts.utility,
    fontSize: typeScale.caption,
    textAlign: "center",
    marginBottom: space.s,
  },
  thinRule: {
    height: StyleSheet.hairlineWidth * 2,
    marginBottom: space.xl,
  },
  section: {
    fontFamily: fonts.utilityStrong,
    fontSize: typeScale.utility,
    marginBottom: space.s,
  },
  headline: {
    fontFamily: fonts.headlineBold,
    fontSize: typeScale.lead,
    lineHeight: 36,
    letterSpacing: -0.5,
    marginBottom: space.m,
  },
  standfirst: {
    fontFamily: fonts.standfirst,
    fontSize: typeScale.standfirst + 1,
    lineHeight: 27,
    marginBottom: space.m,
  },
  byline: {
    fontFamily: fonts.utility,
    fontSize: typeScale.utility,
    marginBottom: space.xl,
  },
  figure: {
    width: "100%",
    maxWidth: articleMeasure + space.l * 2,
    alignItems: "center",
    marginBottom: space.xl,
  },
  image: {
    width: "100%",
    aspectRatio: 3 / 2,
  },
  caption: {
    fontFamily: fonts.bodyItalic,
    fontSize: typeScale.caption,
    lineHeight: 16,
    marginTop: space.xs,
  },
  paragraph: {
    fontFamily: fonts.body,
    fontSize: typeScale.body,
    lineHeight: 28,
    marginBottom: space.l,
  },
  continues: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space.l,
  },
  continuesText: {
    fontFamily: fonts.bodyItalic,
    fontSize: typeScale.small,
    lineHeight: 22,
  },
  missing: {
    fontFamily: fonts.body,
    fontSize: typeScale.body,
    textAlign: "center",
    padding: space.xl,
  },
});
