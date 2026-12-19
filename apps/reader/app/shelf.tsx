/**
 * Spike only (spec 007 design round): three directions for Pick your paper, chosen with ?d=A|B|C.
 * The four Starter Papers are not built yet, so each mini front page takes its stories from today's
 * Masthead Daily: the Front Page for The Morning Brief, and the World, Technology and Culture Sections
 * for the others. A Paper with nothing today shows the day before's front page, with its date, as the
 * spec's state for a Paper not yet delivered. Never merged. The build starts from the design that is signed off.
 */
import { type EditionBundle, type EditionItem, parseEditionBundle } from "@masthead/core";
import {
  BackToPaper,
  ImageWell,
  PaperScreen,
  pressedOpacity,
  Rule,
  singleColumnFontScale,
  space,
  Type,
  usePalette,
} from "@masthead/ui";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { shortDate } from "../features/edition/Words";

type Story = { headline: string; standfirst: string | null; source: string; imageUrl: string | null };
type ShelfPaper = { id: string; name: string; description: string; date: string; lead: Story; others: Story[] };

const starterPapers = [
  {
    id: "morning-brief",
    name: "The Morning Brief",
    description: "The day’s news, the world, science, culture and sport, in one paper.",
    from: "front",
  },
  {
    id: "world-desk",
    name: "The World Desk",
    description: "Governments, diplomacy and reporting from around the world.",
    from: "world",
  },
  {
    id: "technology-ledger",
    name: "The Technology Ledger",
    description: "Space, science, digital rights and security.",
    from: "technology",
  },
  {
    id: "culture-review",
    name: "The Culture Review",
    description: "The arts, and stories from libraries, archives and museums.",
    from: "culture",
  },
] as const;

function story(bundle: EditionBundle, item: EditionItem): Story {
  return {
    headline: item.article.title,
    standfirst: item.article.standfirst,
    source: bundle.sources[item.article.sourceId] ?? item.article.sourceId,
    imageUrl: item.article.imageUrl,
  };
}

function paperFrom(bundle: EditionBundle, paper: (typeof starterPapers)[number]): ShelfPaper | null {
  const items =
    paper.from === "front"
      ? bundle.edition.frontPage
      : (bundle.edition.sections.find((section) => section.sectionId === paper.from)?.items ?? []);
  const [lead, ...others] = items.map((item) => story(bundle, item));
  if (lead === undefined) {
    return null;
  }
  return { id: paper.id, name: paper.name, description: paper.description, date: bundle.date, lead, others };
}

function dayBefore(date: string): string {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

async function bundleAt(url: string): Promise<EditionBundle> {
  const parsed = parseEditionBundle(await (await fetch(url)).json());
  if (!parsed.ok) {
    throw new Error(parsed.reason);
  }
  return parsed.bundle;
}

async function shelfFrom(url: string): Promise<ShelfPaper[]> {
  const today = await bundleAt(url);
  const before = await bundleAt(url.replace("latest.json", `editions/${dayBefore(today.date)}.json`));
  return starterPapers.flatMap((paper) => {
    const shelved = paperFrom(today, paper) ?? paperFrom(before, paper);
    return shelved === null ? [] : [shelved];
  });
}

function useShelf(): ShelfPaper[] | null {
  const [shelf, setShelf] = useState<ShelfPaper[] | null>(null);
  useEffect(() => {
    const url = process.env.EXPO_PUBLIC_EDITION_URL;
    if (url === undefined) {
      console.error("Spike: EXPO_PUBLIC_EDITION_URL is not set");
      return;
    }
    shelfFrom(url).then(setShelf, console.error);
  }, []);
  return shelf;
}

const intro = "Four papers, printed this morning. Pick one to start; you can change it at the end of any edition.";

function Picture({ story: { imageUrl, headline } }: { story: Story }): React.JSX.Element | null {
  if (imageUrl === null) {
    return null;
  }
  return (
    <ImageWell accessibilityLabel={headline}>
      <Image source={imageUrl} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="disk" />
    </ImageWell>
  );
}

function MiniMasthead({ paper, scale = 1 }: { paper: ShelfPaper; scale?: number }): React.JSX.Element {
  return (
    <View style={styles.miniMasthead}>
      <Type role="mastheadSmall" sizeScale={scale} numberOfLines={1} adjustsFontSizeToFit style={styles.centred}>
        {paper.name}
      </Type>
      <Type role="dateline" tone="muted" style={styles.centred}>
        {shortDate(paper.date)}
      </Type>
    </View>
  );
}

/** A: the rack. Each Paper a printed page in a hairline frame, stacked, its description under it. */
function Rack({ shelf }: { shelf: ShelfPaper[] }): React.JSX.Element {
  const palette = usePalette();
  return (
    <>
      <View style={styles.heading}>
        <Type role="sectionTitle" accessibilityRole="header">
          Pick your paper
        </Type>
        <Type role="summary" tone="muted">
          {intro}
        </Type>
      </View>
      {shelf.map((paper) => (
        <View key={paper.id} style={styles.rackItem}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${paper.name}. ${paper.description} Today: ${paper.lead.headline}`}
            style={({ pressed }) => [
              styles.rackPage,
              { borderColor: palette.rule },
              pressed && { opacity: pressedOpacity },
            ]}
          >
            <MiniMasthead paper={paper} />
            <Rule weight="thin" tone="ink" />
            <Picture story={paper.lead} />
            <View style={styles.rackStory}>
              <Type role="headline">{paper.lead.headline}</Type>
              <Type role="credit" tone="muted">
                {paper.lead.source}
              </Type>
            </View>
          </Pressable>
          <Type role="summary" tone="muted" style={styles.rackDescription}>
            {paper.description}
          </Type>
        </View>
      ))}
    </>
  );
}

type StandPage = { id: string; name: string; description: string; paper: ShelfPaper | null };

const offlineLine =
  "You’re offline, so today’s front pages can’t be shown. Pick a paper and it arrives when you’re back online.";
const switchLine = "Today’s other papers. Pick one to switch to it; going back keeps your place.";

function StandHeading({ current, offline }: { current: string | null; offline: boolean }): React.JSX.Element {
  const currentName = starterPapers.find((paper) => paper.id === current)?.name;
  return (
    <View style={styles.heading}>
      {currentName !== undefined && <BackToPaper paperName={currentName} onPress={() => router.back()} />}
      <Type role="sectionTitle" accessibilityRole="header" style={styles.centred}>
        {currentName === undefined ? "Pick your paper" : "Read another paper"}
      </Type>
      <Type role="summary" tone="muted" style={styles.centred}>
        {offline ? offlineLine : currentName === undefined ? intro : switchLine}
      </Type>
    </View>
  );
}

/** B: the newsstand. Tall mini front pages side by side, the next one showing at the edge. */
function Newsstand({
  shelf,
  offline,
  current,
}: {
  shelf: ShelfPaper[];
  offline: boolean;
  current: string | null;
}): React.JSX.Element {
  const palette = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const large = fontScale >= singleColumnFontScale;
  const [index, setIndex] = useState(0);
  const pageWidth = large ? width - 2 * space.l : Math.round(width * 0.8);
  const step = pageWidth + space.m;
  const pages: StandPage[] = starterPapers.map(({ id, name, description }) => ({
    id,
    name,
    description,
    paper: offline ? null : (shelf.find((paper) => paper.id === id) ?? null),
  }));
  const shown = pages[index] ?? pages[0];
  const settle = (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
    setIndex(Math.round(event.nativeEvent.contentOffset.x / step));
  };
  return (
    <>
      <StandHeading current={current} offline={offline} />
      <ScrollView
        horizontal
        decelerationRate="fast"
        snapToInterval={step}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={settle}
        contentContainerStyle={{ paddingHorizontal: (width - pageWidth) / 2, gap: space.m }}
      >
        {pages.map((page) => {
          const reading = page.id === current;
          return (
            <Pressable
              key={page.id}
              accessibilityRole="button"
              accessibilityLabel={[
                page.name,
                reading ? "You’re reading this one." : null,
                page.description,
                page.paper === null ? null : `Today: ${page.paper.lead.headline}`,
              ]
                .filter((part) => part !== null)
                .join(" ")}
              style={({ pressed }) => [
                styles.standPage,
                {
                  width: pageWidth,
                  minHeight: large ? undefined : pageWidth * 1.3,
                  borderColor: reading ? palette.accent : palette.rule,
                  borderWidth: reading ? 2 : StyleSheet.hairlineWidth,
                  backgroundColor: palette.paper,
                },
                pressed && { opacity: pressedOpacity },
              ]}
            >
              <View style={styles.miniMasthead}>
                <Type
                  role="mastheadSmall"
                  sizeScale={0.9}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={styles.centred}
                >
                  {page.name}
                </Type>
                {page.paper !== null && (
                  <Type role="dateline" tone="muted" style={styles.centred}>
                    {shortDate(page.paper.date)}
                  </Type>
                )}
              </View>
              <Rule weight="heavy" tone="ink" />
              {page.paper === null ? (
                <View style={styles.standEmpty}>
                  <Type role="standfirst" style={styles.centred}>
                    {page.description}
                  </Type>
                </View>
              ) : (
                <>
                  <Picture story={page.paper.lead} />
                  <View style={styles.standStory}>
                    <Type role="headline" numberOfLines={large ? undefined : 4}>
                      {page.paper.lead.headline}
                    </Type>
                    {!large && page.paper.lead.standfirst !== null && (
                      <Type role="summary" numberOfLines={3}>
                        {page.paper.lead.standfirst}
                      </Type>
                    )}
                  </View>
                  {!large && (
                    <View style={styles.standRow}>
                      {page.paper.others.slice(0, 2).map((other) => (
                        <View key={other.headline} style={styles.standColumn}>
                          <Rule />
                          <Type role="headlineBrief" numberOfLines={4}>
                            {other.headline}
                          </Type>
                        </View>
                      ))}
                    </View>
                  )}
                </>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      {shown !== undefined && (
        <View style={styles.standCaption}>
          {shown.id === current && (
            <Type role="sectionLabel" tone="accent" style={styles.centred}>
              You’re reading this one
            </Type>
          )}
          {shown.paper !== null && (
            <Type role="summary" tone="muted" style={styles.centred}>
              {shown.description}
            </Type>
          )}
          <Type role="dateline" tone="muted" style={styles.centred}>
            {`${index + 1} of ${pages.length}`}
          </Type>
        </View>
      )}
    </>
  );
}

/** C: the contents page. Type only: each Paper's masthead, today's lead and a small picture, between rules. */
function Contents({ shelf }: { shelf: ShelfPaper[] }): React.JSX.Element {
  const date = shelf[0]?.date;
  return (
    <>
      <View style={styles.contentsHead}>
        <Type role="sectionTitle" accessibilityRole="header">
          Pick your paper
        </Type>
        {date !== undefined && (
          <Type role="dateline" tone="muted">
            {`Printed this morning, ${shortDate(date)}`}
          </Type>
        )}
      </View>
      <Rule weight="heavy" tone="ink" />
      {shelf.map((paper) => (
        <View key={paper.id}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${paper.name}. ${paper.description} Today: ${paper.lead.headline}`}
            style={({ pressed }) => [styles.contentsRow, pressed && { opacity: pressedOpacity }]}
          >
            <Type role="mastheadSmall" sizeScale={0.9} numberOfLines={1} adjustsFontSizeToFit>
              {paper.name}
            </Type>
            {paper.date !== date && (
              <Type role="dateline" tone="muted">
                {`Nothing new today. ${shortDate(paper.date)}:`}
              </Type>
            )}
            <View style={styles.contentsBody}>
              <View style={styles.contentsText}>
                <Type role="headlineBrief">{paper.lead.headline}</Type>
                <Type role="summary" tone="muted">
                  {paper.description}
                </Type>
              </View>
              {paper.lead.imageUrl !== null && (
                <Image
                  source={paper.lead.imageUrl}
                  style={styles.thumbnail}
                  contentFit="cover"
                  cachePolicy="disk"
                  accessibilityElementsHidden
                />
              )}
            </View>
          </Pressable>
          <Rule />
        </View>
      ))}
      <Type role="summary" tone="muted" style={styles.contentsFoot}>
        You can change paper at the end of any edition.
      </Type>
    </>
  );
}

export default function ShelfSpike(): React.JSX.Element {
  const { d = "A", state, from } = useLocalSearchParams<{ d?: string; state?: string; from?: string }>();
  const shelf = useShelf();
  const insets = useSafeAreaInsets();
  const current = from === "edition" ? "morning-brief" : null;
  const offline = state === "offline";
  const padding = { paddingTop: insets.top + space.l, paddingBottom: insets.bottom + space.xxl };
  if (state === "loading" || (shelf === null && !offline)) {
    return (
      <PaperScreen>
        <View style={padding}>{d === "B" ? <StandHeading current={current} offline={false} /> : null}</View>
      </PaperScreen>
    );
  }
  const papers = shelf ?? [];
  const direction =
    d === "B" ? (
      <Newsstand shelf={papers} offline={offline} current={current} />
    ) : d === "C" ? (
      <Contents shelf={papers} />
    ) : (
      <Rack shelf={papers} />
    );
  return (
    <PaperScreen>
      <ScrollView contentContainerStyle={[d === "B" ? styles.standScreen : styles.screen, padding]}>
        {direction}
      </ScrollView>
    </PaperScreen>
  );
}

const thumbnailSize = 76;

const styles = StyleSheet.create({
  screen: { paddingHorizontal: space.l },
  standScreen: {},
  centred: { textAlign: "center" },
  heading: { gap: space.s, marginBottom: space.xl, paddingHorizontal: space.l },
  miniMasthead: { gap: space.xs, paddingVertical: space.s },
  rackItem: { marginBottom: space.xxl, gap: space.s },
  rackPage: { borderWidth: StyleSheet.hairlineWidth, padding: space.m, gap: space.m },
  rackStory: { gap: space.xs },
  rackDescription: { paddingHorizontal: space.xs },
  standPage: { borderWidth: StyleSheet.hairlineWidth, padding: space.m, gap: space.m },
  standStory: { gap: space.s },
  standEmpty: { flex: 1, justifyContent: "center", paddingHorizontal: space.s },
  standRow: { flexDirection: "row", gap: space.m },
  standColumn: { flex: 1, gap: space.s },
  standCaption: { gap: space.s, marginTop: space.l, paddingHorizontal: space.xl },
  contentsHead: { gap: space.xs, marginBottom: space.m },
  contentsRow: { paddingVertical: space.l, gap: space.s },
  contentsBody: { flexDirection: "row", gap: space.m, alignItems: "flex-start" },
  contentsText: { flex: 1, gap: space.xs },
  thumbnail: { width: thumbnailSize, height: thumbnailSize },
  contentsFoot: { marginTop: space.l },
});
