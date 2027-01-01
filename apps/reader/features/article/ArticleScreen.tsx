import {
  articleStandfirst,
  type EditionBundle,
  type EditionItem,
  findEditionItem,
  readingOf,
  paperDay,
} from "@slowpaper/core";
import { BackToPaper, PaperScreen, space, StateMessage, TextLink } from "@slowpaper/ui";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { router, useFocusEffect } from "../app-shell/Router";
import { goBack } from "../app-shell/GoBack";
import { finishTapTiming } from "../diagnostics/TapTimer";
import { rememberEdition, savedEdition, shownEdition } from "../edition/CurrentEdition";
import { fullTextOf } from "../edition/FullTexts";
import { whyLinkLabel } from "../why/WhyWords";
import { fullStoryLabel, notInPaper, pageCredit, published } from "./ArticleWords";
import { StoryView } from "./StoryView";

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

function Story({ bundle, item }: { bundle: EditionBundle; item: EditionItem }): React.JSX.Element {
  const { article } = item;
  const source = bundle.sources[article.sourceId] ?? article.sourceId;
  const [fullText] = useState(() => fullTextOf(article));
  return (
    <>
      <BackToPaper paperName={bundle.paper.name} onPress={goBack} />
      <StoryView
        story={article}
        standfirst={articleStandfirst(article)}
        source={source}
        line={published(article.publishedAt, { date: paperDay(bundle), timezone: bundle.paper.timezone })}
        reading={readingOf(bundle, article)}
        openLabel={fullStoryLabel(source)}
        fullText={fullText}
        creditOf={pageCredit}
        noWholeStories={bundle.noWholeStories}
      />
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
