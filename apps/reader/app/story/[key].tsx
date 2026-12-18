/**
 * Spike only (spec 006 design round): direction B, picture-led, with every state for sign-off.
 * Query parameters draw the states the screen cannot reach by itself on the simulator:
 * frame=first (the image not yet drawn), brief=1 (no image or standfirst), notice=offline|failed.
 * Never merged. The build starts from the design that is signed off.
 */
import { type EditionBundle, type EditionItem, parseEditionBundle } from "@masthead/core";
import {
  articleMeasure,
  buttonCornerRadius,
  PaperScreen,
  pressedOpacity,
  Rule,
  space,
  StateMessage,
  touchTarget,
  Type,
  usePalette,
} from "@masthead/ui";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { savedEditionStore } from "../../features/edition/SavedEdition";
import { clockTime } from "../../features/edition/Words";

type Story = { bundle: EditionBundle | null; item: EditionItem | null };
type Notice = "offline" | "failed" | null;

const feedEllipsis = /\s*(\[\s*(\.\.\.|…)\s*\]|\.\.\.|…)\s*$/u;

const noticeLines = {
  offline: "The full story needs a connection. Try again when you’re online.",
  failed: "The publisher’s page didn’t open. Try again in a moment.",
};

function find(bundle: EditionBundle, key: string): EditionItem | null {
  const all = [...bundle.edition.frontPage, ...bundle.edition.sections.flatMap((section) => section.items)];
  return all.find((item) => item.storyKey === key) ?? null;
}

function useStory(key: string): Story | null {
  const [story, setStory] = useState<Story | null>(null);
  useEffect(() => {
    savedEditionStore.read().then((json) => {
      const parsed = json === null ? null : parseEditionBundle(JSON.parse(json));
      const bundle = parsed?.ok ? parsed.bundle : null;
      setStory({ bundle, item: bundle === null ? null : find(bundle, key) });
    }, console.error);
  }, [key]);
  return story;
}

function published(bundle: EditionBundle, at: number): string {
  const time = clockTime(at, bundle.paper.timezone);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: bundle.paper.timezone }).format(new Date(at));
  return day === bundle.date ? `Published ${time}` : `Published yesterday, ${time}`;
}

function goBack(): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/");
  }
}

function Back({ paperName }: { paperName: string }): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Back to ${paperName}`}
      onPress={goBack}
      style={({ pressed }) => [styles.back, pressed && { opacity: pressedOpacity }]}
    >
      <Type role="mastheadSmall" sizeScale={0.75}>
        {paperName}
      </Type>
    </Pressable>
  );
}

function Picture({ uri, label, drawn }: { uri: string; label: string; drawn: boolean }): React.JSX.Element | null {
  const palette = usePalette();
  const [failed, setFailed] = useState(false);
  if (failed) {
    return null;
  }
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[styles.picture, { backgroundColor: palette.rule }]}
    >
      {drawn ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={0}
          onError={() => setFailed(true)}
        />
      ) : null}
    </View>
  );
}

function standfirstOf(item: EditionItem): string | null {
  const text = item.article.standfirst;
  if (text === null) {
    return null;
  }
  return item.article.excerptTruncated ? `${text.replace(feedEllipsis, "").trimEnd()}…` : text;
}

function Article({
  bundle,
  item,
  brief,
  imageDrawn,
  notice,
}: {
  bundle: EditionBundle;
  item: EditionItem;
  brief: boolean;
  imageDrawn: boolean;
  notice: Notice;
}): React.JSX.Element {
  const palette = usePalette();
  const source = bundle.sources[item.article.sourceId] ?? item.article.sourceId;
  const standfirst = brief ? null : standfirstOf(item);
  const imageUrl = brief ? null : item.article.imageUrl;
  return (
    <>
      {imageUrl === null ? (
        <Rule />
      ) : (
        <View style={styles.bleed}>
          <Picture uri={imageUrl} label={item.article.title} drawn={imageDrawn} />
        </View>
      )}
      <Type role="headlineLead" accessibilityRole="header" style={styles.gapL}>
        {item.article.title}
      </Type>
      <View style={[styles.gapM, styles.meta]}>
        <Type role="byline">{source}</Type>
        {item.article.byline === null ? null : (
          <Type role="byline" tone="muted">
            {item.article.byline}
          </Type>
        )}
        <Type role="dateline" tone="muted">
          {published(bundle, item.article.publishedAt)}
        </Type>
      </View>
      {standfirst === null ? null : (
        <Type role="body" style={styles.gapL}>
          {standfirst}
        </Type>
      )}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Read the full story at ${source}`}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: palette.accent },
          pressed && { opacity: pressedOpacity },
        ]}
      >
        <Type role="sectionLabel" tone="paper" style={styles.centred}>
          Read the full story at {source}
        </Type>
      </Pressable>
      {notice === null ? null : (
        <Type role="summary" tone="muted" style={[styles.gapM, styles.centred]}>
          {noticeLines[notice]}
        </Type>
      )}
    </>
  );
}

export default function StoryRoute(): React.JSX.Element {
  const params = useLocalSearchParams<{ key: string; frame?: string; brief?: string; notice?: string }>();
  const story = useStory(params.key);
  const insets = useSafeAreaInsets();
  const notice: Notice = params.notice === "offline" || params.notice === "failed" ? params.notice : null;
  return (
    <PaperScreen>
      <View style={{ height: insets.top }} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }}>
        <View style={styles.column}>
          {story === null ? null : story.bundle === null || story.item === null ? (
            <StateMessage
              title="Not in today’s paper"
              body="The story this link points to isn’t in today’s Edition."
              action={{
                label: story.bundle === null ? "Open today’s paper" : `Back to ${story.bundle.paper.name}`,
                onPress: goBack,
              }}
            />
          ) : (
            <>
              <Back paperName={story.bundle.paper.name} />
              <Article
                bundle={story.bundle}
                item={story.item}
                brief={params.brief === "1"}
                imageDrawn={params.frame !== "first"}
                notice={notice}
              />
            </>
          )}
        </View>
      </ScrollView>
    </PaperScreen>
  );
}

const styles = StyleSheet.create({
  column: { width: "100%", maxWidth: articleMeasure, alignSelf: "center", paddingHorizontal: space.l },
  back: { minHeight: touchTarget, justifyContent: "center", alignItems: "center", paddingVertical: space.s },
  picture: { width: "100%", aspectRatio: 3 / 2, overflow: "hidden" },
  bleed: { marginHorizontal: -space.l },
  meta: { gap: space.xs },
  centred: { textAlign: "center" },
  button: {
    marginTop: space.xl,
    minHeight: touchTarget,
    borderRadius: buttonCornerRadius,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.l,
    paddingVertical: space.m,
  },
  gapS: { marginTop: space.s },
  gapM: { marginTop: space.m },
  gapL: { marginTop: space.l },
});
