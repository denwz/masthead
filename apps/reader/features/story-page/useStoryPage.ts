import type { Article } from "@slowpaper/core";
import { useEffect, useState } from "react";

import { mayReadPage, readStoryPage } from "./ReadHere";
import type { PageStory } from "./ReadPage";

export type StoryPage = { kind: "asking" } | PageStory;

/** The page of a story the reader opened, asked for once. Null when the phone doesn't ask for it. */
export function useStoryPage(
  article: Article,
  { noWholeStories, isHere }: { noWholeStories: readonly string[]; isHere: boolean },
): StoryPage | null {
  const [asks] = useState(() => !isHere && mayReadPage(article, noWholeStories));
  const [page, setPage] = useState<StoryPage | null>(asks ? { kind: "asking" } : null);
  useEffect(() => {
    if (!asks) {
      return undefined;
    }
    const leaving = new AbortController();
    void readStoryPage(article, noWholeStories, leaving.signal).then((story) => {
      if (!leaving.signal.aborted) {
        if (story.kind === "elsewhere") {
          console.info(`A story opens at its publisher: ${story.reason}`);
        }
        setPage(story);
      }
    });
    return () => leaving.abort();
  }, [article, asks, noWholeStories]);
  return page;
}
