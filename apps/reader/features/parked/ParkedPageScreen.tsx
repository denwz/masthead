import { readsFromRight, siteOf } from "@slowpaper/core";
import { BackToPaper, PaperScreen, space, TextLink } from "@slowpaper/ui";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { goBack } from "../app-shell/GoBack";
import { Redirect } from "../app-shell/Router";
import { StoryView } from "../article/StoryView";
import { shownEdition } from "../edition/CurrentEdition";
import { pageKey, sitesWithoutWholeStories } from "./PageToRead";
import { type ParkedStore, parkedStore } from "./ParkedStore";
import { backToParked, openPageLabel, parkedCredit, parkedHeadline, parkedOn } from "./ParkedWords";

/** A parked page, read in the paper (docs/specs/024-read-it-here.md). Only what the reader parked opens here. */
export function ParkedPageScreen({
  page,
  from,
  store = parkedStore,
}: {
  page: string;
  from?: string;
  store?: ParkedStore;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const [link] = useState(() => store.current().links.find(({ url }) => pageKey(url) === page));
  const [noWholeStories] = useState(sitesWithoutWholeStories);
  const [story] = useState(
    () =>
      link && {
        title: parkedHeadline(link),
        standfirst: link.summary,
        byline: null,
        canonicalUrl: link.url,
        imageUrl: null,
      },
  );
  // The list is a sheet, and what opens from it is one too.
  const isSheet = from === "list";
  const paperName = from === "paper" ? shownEdition()?.paper.name : undefined;
  if (link === undefined || story === undefined) {
    return <Redirect href="/parked" />;
  }
  return (
    <PaperScreen isSheet={isSheet}>
      <ScrollView
        contentContainerStyle={{ paddingTop: isSheet ? space.m : insets.top, paddingBottom: insets.bottom + space.xxl }}
        testID="parked-page"
      >
        {paperName === undefined ? (
          <View style={styles.back}>
            <TextLink label={backToParked} role="button" onPress={goBack} />
          </View>
        ) : (
          <BackToPaper paperName={paperName} onPress={goBack} />
        )}
        <StoryView
          story={story}
          standfirst={story.standfirst}
          source={link.site === siteOf(link.url) ? null : link.site}
          line={parkedOn(link)}
          reading={{ language: null, fromRight: readsFromRight(story.title) }}
          creditOf={parkedCredit}
          openLabel={openPageLabel(link.site)}
          noWholeStories={noWholeStories}
        />
      </ScrollView>
    </PaperScreen>
  );
}

const styles = StyleSheet.create({
  back: { paddingHorizontal: space.l },
});
