import { type Article as FeedStory, type FullText, printedStory, type Reading, siteOf } from "@slowpaper/core";
import { Article, StoryEnd, StoryReading, StoryText, usePalette } from "@slowpaper/ui";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Linking, StyleSheet } from "react-native";

import { Link } from "../app-shell/Router";
import { printedPage } from "../story-page/ReadHere";
import { useStoryPage } from "../story-page/useStoryPage";
import {
  fetchedForYou,
  linkOfflineNotice,
  mailFailedNotice,
  offlineNotice,
  originalLabel,
  pageFailedNotice,
  picturesLeftOut,
  pictureTerms,
  readingOn,
  storyCredit,
} from "./ArticleWords";
import { visitPage } from "./PublisherPage";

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

export type StoryViewProps = {
  story: Pick<FeedStory, "title" | "standfirst" | "byline" | "canonicalUrl" | "imageUrl">;
  /** What is printed above the text, until the text itself begins with it. */
  standfirst: string | null;
  /** The publisher's name. Null when only its address is known: then the site's name, as the page's own says it. */
  source: string | null;
  /** Under the source: when it was published, or parked. */
  line: string;
  reading: Reading;
  /** Where a text from a page came from, and who wrote it, as the first sentence of its end. */
  creditOf: (source: string, author: string | null) => string;
  /** The button to the publisher's page, for a story that isn't here whole. */
  openLabel: string;
  /** The text that came with the paper, where its licence allows it. */
  fullText?: FullText | null;
  noWholeStories: readonly string[];
};

/** A story the reader opened: whole where its text came with the paper (spec 014) or from its page (spec 024). */
export function StoryView({
  story,
  standfirst,
  source: publisher,
  line,
  reading,
  creditOf,
  openLabel,
  fullText = null,
  noWholeStories,
}: StoryViewProps): React.JSX.Element {
  const palette = usePalette();
  const isPastFirstFrame = useAfterFirstFrame();
  const [pictureFailed, setPictureFailed] = useState(false);
  const [notice, setNotice] = useState<Notice | undefined>(undefined);
  const page = useStoryPage(story, { noWholeStories, isHere: fullText !== null });
  const pageStory = page?.kind === "whole" ? page : null;
  const source = publisher ?? pageStory?.site ?? siteOf(story.canonicalUrl);
  const whole = fullText ?? pageStory;
  const licence = whole?.licence ?? null;
  const printed = fullText !== null ? printedStory(story, fullText) : pageStory && printedPage(story, pageStory.blocks);
  const isLinkInStory =
    notice !== undefined && printed?.blocks.some((block) => block.runs.some((run) => run.url === notice.url));
  const imageUrl = pictureFailed ? null : story.imageUrl;

  const say = (reason: string, url: string): void => {
    setNotice({ line: reason, url });
    AccessibilityInfo.announceForAccessibility(reason);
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
  const openOriginal = (): Promise<void> => openPage(story.canonicalUrl, true);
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
    <StoryReading {...reading}>
      <Article
        headline={printed?.title ?? story.title}
        source={source}
        byline={story.byline ?? undefined}
        published={line}
        standfirst={printed?.standfirst === null ? undefined : (standfirst ?? undefined)}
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
        action={whole === null && page?.kind !== "asking" ? { label: openLabel, onPress: openOriginal } : undefined}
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
                    ? `${creditOf(source, pageStory?.author ?? story.byline)} ${fetchedForYou({ hasLicence: licence !== null })}`
                    : storyCredit(source, story.byline)
                }
                licence={
                  licence === null ? undefined : { name: licence.name, onPress: () => openPage(licence.url, false) }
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
  );
}
