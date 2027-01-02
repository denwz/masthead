import { type ParkedLink, readsFromRight } from "@slowpaper/core";
import { ParkedPage, StoryReading } from "@slowpaper/ui";

import { type ParkedStore, parkedStore } from "./ParkedStore";
import { keepLabel, keptLabel, parkedHeadline, parkedLine } from "./ParkedWords";
import { useParkedPages } from "./useParkedPages";

/** One parked page as the paper prints it. */
export function ParkedInPaper({
  link,
  store = parkedStore,
}: {
  link: ParkedLink;
  store?: ParkedStore;
}): React.JSX.Element {
  const { notice, open, keep } = useParkedPages(store, "paper");
  const headline = parkedHeadline(link);
  const label = link.isKept ? keptLabel : keepLabel;
  return (
    <StoryReading language={null} fromRight={readsFromRight(headline)}>
      <ParkedPage
        headline={headline}
        summary={link.summary ?? undefined}
        line={parkedLine(link)}
        onPress={() => open(link)}
        keep={{ label, accessibilityLabel: `${label}: ${headline}`, onPress: () => keep(link, !link.isKept) }}
        notice={notice?.line}
      />
    </StoryReading>
  );
}
