import {
  articleStandfirst,
  type EditionBundle,
  type EditionItem,
  findEditionItem,
  printedStory,
  readingOf,
  paperDay,
} from "@slowpaper/core";
import {
  Article,
  BackToPaper,
  PaperScreen,
  space,
  StateMessage,
  StoryEnd,
  StoryReading,
  StoryText,
  TextLink,
  usePalette,
} from "@slowpaper/ui";
import { Image } from "expo-image";
import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, Linking, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Link, router, useFocusEffect } from "../app-shell/Router";
import { finishTapTiming } from "../diagnostics/TapTimer";
import { rememberEdition, savedEdition, shownEdition } from "../edition/CurrentEdition";
import { fullTextOf } from "../edition/FullTexts";
import { printedPage } from "../story-page/ReadHere";
import { useStoryPage } from "../story-page/useStoryPage";
import { whyLinkLabel } from "../why/WhyWords";
import {
  fullStoryLabel,
  linkOfflineNotice,
  mailFailedNotice,
  notInPaper,
  offlineNotice,
  originalLabel,
  pageCredit,
  pageFailedNotice,
  picturesLeftOut,
  pictureTerms,
  published,
  readingOn,
  storyCredit,
} from "./ArticleWords";
import { visitPage } from "./PublisherPage";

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
          if (bundle !== null) {
            // The saved Edition is now the one in memory, so "Why is this here?" opens from it without a read.
            rememberEdition(bundle);
          }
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

/** Why a page did not open, said where the reader tapped. */
type Notice = { line: string; url: string };

/** How much of a full story the first frame draws: more than a screen, so nothing seems missing. */
const firstFrameBlocks = 8;

/** The picture and the rest of a long story come on the frame after, so the first frame stays light (item 5). */
function useAfterFirstFrame(): boolean {
  const [isPast, setIsPast] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsPast(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return isPast;
}

function Story({ bundle, item }: { bundle: EditionBundle; item: EditionItem }): React.JSX.Element {
  const palette = usePalette();
  const isPastFirstFrame = useAfterFirstFrame();
  const [pictureFailed, setPictureFailed] = useState(false);
  const [notice, setNotice] = useState<Notice | undefined>(undefined);
  const { article } = item;
  const source = bundle.sources[article.sourceId] ?? article.sourceId;
  const [fullText] = useState(() => fullTextOf(article));
  const page = useStoryPage(article, { noWholeStories: bundle.noWholeStories, isHere: fullText !== null });
  const pageStory = page?.kind === "whole" ? page : null;
  const whole = fullText ?? pageStory;
  const printed =
    fullText !== null ? printedStory(article, fullText) : pageStory && printedPage(article, pageStory.blocks);
  const isLinkInStory =
    notice !== undefined && printed?.blocks.some((block) => block.runs.some((run) => run.url === notice.url));
  const imageUrl = pictureFailed ? null : article.imageUrl;

  const say = (line: string, url: string): void => {
    setNotice({ line, url });
    AccessibilityInfo.announceForAccessibility(line);
  };

  const openPage = async (url: string, readerMode: boolean): Promise<void> => {
    setNotice(undefined);
    const visit = await visitPage(url, { readerMode, palette });
    if (visit === "offline") {
      say(whole === null ? offlineNotice : linkOfflineNotice, url);
    } else if (visit === "failed") {
      say(pageFailedNotice, url);
    }
  };
  const openOriginal = (): Promise<void> => openPage(article.canonicalUrl, true);
  const openLink = async (url: string): Promise<void> => {
    if (!url.startsWith("mailto:")) {
      await openPage(url, false);
      return;
    }
    setNotice(undefined);
    try {
      await Linking.openURL(url);
    } catch (cause) {
      console.info("No app opened an email address in a story", cause);
      say(mailFailedNotice, url);
    }
  };

  return (
    <>
      <BackToPaper paperName={bundle.paper.name} onPress={goBack} />
      <StoryReading {...readingOf(bundle, article)}>
        <Article
          headline={printed?.title ?? article.title}
          source={source}
          byline={article.byline ?? undefined}
          published={published(article.publishedAt, { date: paperDay(bundle), timezone: bundle.paper.timezone })}
          standfirst={printed?.standfirst === null ? undefined : (articleStandfirst(article) ?? undefined)}
          renderImage={
            imageUrl === null
              ? undefined
              : () =>
                  isPastFirstFrame ? (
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
          action={
            whole === null && page?.kind !== "asking"
              ? { label: fullStoryLabel(source), onPress: openOriginal }
              : undefined
          }
          notice={page?.kind === "asking" ? readingOn(source) : isLinkInStory ? undefined : notice?.line}
        >
          {whole === null || printed === null ? null : (
            <>
              <StoryText
                blocks={isPastFirstFrame ? printed.blocks : printed.blocks.slice(0, firstFrameBlocks)}
                onOpenLink={openLink}
                notice={notice}
              />
              {isPastFirstFrame ? (
                <StoryEnd
                  credit={
                    fullText === null
                      ? pageCredit(source, pageStory?.author ?? article.byline)
                      : storyCredit(source, article.byline)
                  }
                  licence={
                    fullText === null
                      ? undefined
                      : { name: fullText.licence.name, onPress: () => openPage(fullText.licence.url, false) }
                  }
                  notes={[
                    ...(fullText === null || imageUrl === null ? [] : [pictureTerms]),
                    ...(whole.picturesLeftOut ? [picturesLeftOut] : []),
                  ]}
                  link={{ label: originalLabel(source), onPress: openOriginal }}
                />
              ) : null}
            </>
          )}
        </Article>
      </StoryReading>
      <View style={styles.why}>
        <TextLink
          label={whyLinkLabel}
          align="centre"
          onPress={() => router.push({ pathname: "/why/[key]", params: { key: item.storyKey } })}
        />
      </View>
    </>
  );
}

/** One story from the paper (spec 006): what the feed gave, and the way on to the publisher's page. */
export function ArticleScreen({
  storyKey,
  shown = shownEdition,
}: {
  storyKey: string;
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
        {story.kind === "found" ? <Story bundle={story.bundle} item={story.item} /> : null}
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
  why: { paddingHorizontal: space.l, marginTop: space.s },
});
