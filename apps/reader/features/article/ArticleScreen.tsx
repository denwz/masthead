import { articleStandfirst, type EditionBundle, type EditionItem, findEditionItem } from "@masthead/core";
import { Article, BackToPaper, PaperScreen, space, StateMessage, usePalette } from "@masthead/ui";
import NetInfo from "@react-native-community/netinfo";
import { Image } from "expo-image";
import { Link, router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { finishTapTiming } from "../diagnostics/TapTimer";
import { savedEdition, shownEdition } from "../edition/CurrentEdition";
import { type Direction, WhyLink, WhyNote } from "../why/WhySpike";
import { fullStoryLabel, notInPaper, offlineNotice, pageFailedNotice, published } from "./ArticleWords";

type StoryState =
  | { kind: "reading" }
  | { kind: "found"; bundle: EditionBundle; item: EditionItem }
  | { kind: "missing"; paperName: string | null };

function storyIn(bundle: EditionBundle | null, storyKey: string): StoryState {
  const item = bundle === null ? null : findEditionItem(bundle, storyKey);
  if (bundle === null || item === null) {
    return { kind: "missing", paperName: bundle?.paper.name ?? null };
  }
  return { kind: "found", bundle, item };
}

/** The story from the Edition on screen at once; from the saved Edition when the app opened on a link to it. */
function useStory(storyKey: string, shownNow: () => EditionBundle | null): StoryState {
  const [state, setState] = useState<StoryState>(() => {
    const shown = shownNow();
    return shown === null ? { kind: "reading" } : storyIn(shown, storyKey);
  });
  const isReading = state.kind === "reading";
  useEffect(() => {
    if (!isReading) {
      return undefined;
    }
    let isCurrent = true;
    savedEdition().then(
      (bundle) => {
        if (isCurrent) {
          setState(storyIn(bundle, storyKey));
        }
      },
      (cause: unknown) => {
        console.error("The saved Edition could not be read for a story", cause);
        if (isCurrent) {
          setState({ kind: "missing", paperName: null });
        }
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [isReading, storyKey]);
  return state;
}

function goBack(): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/");
  }
}

/** The picture from the disk cache, drawn on the frame after the text so the first frame stays light (item 5). */
function usePictureAfterFirstFrame(): boolean {
  const [canDraw, setCanDraw] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setCanDraw(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return canDraw;
}

function Story({
  bundle,
  item,
  direction,
  sample,
}: {
  bundle: EditionBundle;
  item: EditionItem;
  direction: Direction;
  sample: string | undefined;
}): React.JSX.Element {
  const palette = usePalette();
  const [noteOpen, setNoteOpen] = useState(false);
  const canDrawPicture = usePictureAfterFirstFrame();
  const [pictureFailed, setPictureFailed] = useState(false);
  const [notice, setNotice] = useState<string | undefined>(undefined);
  const { article } = item;
  const source = bundle.sources[article.sourceId] ?? article.sourceId;
  const imageUrl = pictureFailed ? null : article.imageUrl;

  const say = (line: string): void => {
    setNotice(line);
    AccessibilityInfo.announceForAccessibility(line);
  };

  const openPublisherPage = async (): Promise<void> => {
    setNotice(undefined);
    const network = await NetInfo.fetch();
    if (network.isConnected === false) {
      say(offlineNotice);
      return;
    }
    try {
      await WebBrowser.openBrowserAsync(article.canonicalUrl, {
        readerMode: true,
        controlsColor: palette.accent,
        toolbarColor: palette.paper,
        dismissButtonStyle: "close",
      });
    } catch (cause) {
      console.error(`The publisher's page did not open: ${article.canonicalUrl}`, cause);
      say(pageFailedNotice);
    }
  };

  return (
    <>
      <BackToPaper paperName={bundle.paper.name} onPress={goBack} />
      <Article
        headline={article.title}
        source={source}
        byline={article.byline ?? undefined}
        published={published(article.publishedAt, { date: bundle.date, timezone: bundle.paper.timezone })}
        standfirst={articleStandfirst(article) ?? undefined}
        renderImage={
          imageUrl === null
            ? undefined
            : () =>
                canDrawPicture ? (
                  <Image
                    source={{ uri: imageUrl }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={0}
                    accessible={false}
                    onError={() => setPictureFailed(true)}
                    testID="article-picture"
                  />
                ) : null
        }
        wrapZoomTarget={(target) => <Link.AppleZoomTarget>{target}</Link.AppleZoomTarget>}
        action={{ label: fullStoryLabel(source), onPress: openPublisherPage }}
        notice={notice}
      />
      {direction === "A" && noteOpen ? (
        <WhyNote bundle={bundle} item={item} />
      ) : (
        <WhyLink
          onPress={() => {
            if (direction === "A") {
              setNoteOpen(true);
            } else {
              router.push({
                pathname: direction === "B" ? "/why-sheet/[key]" : "/why/[key]",
                params: sample === undefined ? { key: item.storyKey } : { key: item.storyKey, sample },
              });
            }
          }}
        />
      )}
    </>
  );
}

/** One story from the paper (spec 006): what the feed gave, and the way on to the publisher's page. */
export function ArticleScreen({
  storyKey,
  shown = shownEdition,
  direction = "A",
  sample,
}: {
  storyKey: string;
  direction?: Direction;
  sample?: string;
  /** The Edition on screen, if any; tests pass their own. */
  shown?: () => EditionBundle | null;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const story = useStory(storyKey, shown);
  useFocusEffect(useCallback(() => finishTapTiming(), []));
  return (
    <PaperScreen>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + space.xxl }}
        testID="article"
      >
        {story.kind === "found" ? (
          <Story bundle={story.bundle} item={story.item} direction={direction} sample={sample} />
        ) : null}
        {story.kind === "missing" ? (
          <View style={styles.missing}>
            <StateMessage
              title={notInPaper.title}
              body={notInPaper.body}
              action={{ label: notInPaper.back(story.paperName), onPress: goBack }}
            />
          </View>
        ) : null}
      </ScrollView>
    </PaperScreen>
  );
}

const styles = StyleSheet.create({
  missing: { paddingHorizontal: space.l },
});
