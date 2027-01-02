import type { Article } from "@slowpaper/core";
import { useEffect, useState } from "react";

import { countVisit, mayReadPage, readStoryPage, type StoryHere } from "./ReadHere";

export type StoryPage = { kind: "asking" } | StoryHere;

/** The page of a story the reader opened, asked for once. Null when the phone doesn't ask for it. */
export function useStoryPage(
  article: Pick<Article, "canonicalUrl" | "standfirst">,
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
        } else if (story.counter !== null) {
          void countVisit(story.counter);
        }
        setPage(story);
      }
    });
    return () => leaving.abort();
  }, [article, asks, noWholeStories]);
  return page;
}
