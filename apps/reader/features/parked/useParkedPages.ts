import { keepLink, type ParkedLink } from "@slowpaper/core";
import { usePalette } from "@slowpaper/ui";
import { useState } from "react";
import { AccessibilityInfo } from "react-native";

import { router } from "../app-shell/Router";
import { visitPage } from "../article/PublisherPage";
import { mayReadPage } from "../story-page/ReadHere";
import { pageKey, sitesWithoutWholeStories } from "./PageToRead";
import { parkedNotSaved, parkedOffline, parkedPageFailed } from "./ParkedWords";
import type { ParkedStore } from "./ParkedStore";

/** Opening and keeping parked pages from the paper or their list, and what to say when that didn't work. */
export function useParkedPages(
  store: ParkedStore,
  from: "paper" | "list",
): {
  /** `url` is the page it is about, or null for the page as a whole. */
  notice: { line: string; url: string | null } | undefined;
  say: (line: string | undefined, url?: string) => void;
  open: (link: ParkedLink) => Promise<void>;
  change: (edit: Parameters<ParkedStore["change"]>[0], url?: string) => Promise<boolean>;
  keep: (link: ParkedLink, isKept: boolean) => Promise<boolean>;
} {
  const palette = usePalette();
  const [notice, setNotice] = useState<{ line: string; url: string | null } | undefined>(undefined);
  const say = (line: string | undefined, url: string | null = null): void => {
    setNotice(line === undefined ? undefined : { line, url });
    if (line !== undefined) {
      AccessibilityInfo.announceForAccessibility(line);
    }
  };
  const change = async (edit: Parameters<ParkedStore["change"]>[0], url?: string): Promise<boolean> => {
    say(undefined);
    try {
      await store.change(edit);
      return true;
    } catch (cause) {
      console.error("A change to the parked pages was undone", cause);
      say(parkedNotSaved, url);
      return false;
    }
  };
  return {
    notice,
    say,
    change,
    open: async ({ url }) => {
      say(undefined);
      if (mayReadPage({ canonicalUrl: url }, sitesWithoutWholeStories())) {
        router.push({ pathname: "/parked-page", params: { page: pageKey(url), from } });
        return;
      }
      const visit = await visitPage(url, { readerMode: true, palette });
      if (visit !== "opened") {
        say(visit === "offline" ? parkedOffline : parkedPageFailed, url);
      }
    },
    keep: (link, isKept) => change((parked) => keepLink(parked, link.url, isKept), link.url),
  };
}
