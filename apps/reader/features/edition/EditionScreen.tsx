import {
  type AcrossStory as PlacedAcross,
  type ColumnStory as PlacedStory,
  type DeliveryClock,
  type EditionBundle,
  editionDate,
  lastDelivery,
  layoutEdition,
  type LayoutOptions,
  type LayoutRow,
  type MoonDay,
  parkedSection,
  namesPerLine,
  ownPaperId,
  paperWidth,
  type PrintedStory,
  paperDay,
  printParked,
  printWaiting,
  waitingLinks,
  retime,
  type WideRow,
  withBackPage,
  type YearDay,
} from "@slowpaper/core";
import {
  AcrossStory,
  articleMeasure,
  type AcrossStorySize,
  BesideNews,
  Brief,
  Colophon,
  type ColophonAction,
  type ColophonProps,
  ColumnStory,
  DailyCorner,
  InBrief,
  LeadStory,
  Masthead,
  type MastheadProps,
  OpeningLine,
  OwnPages,
  paperMeasure,
  PaperScreen,
  paperSpacing,
  PictureStory,
  QuietLine,
  Rule,
  SectionHead,
  SectionIndex,
  sectionIndexEntry,
  SectionIndexRow,
  SectionLead,
  SectionStory,
  singleColumnFontScale,
  smallPictureSize,
  space,
  StateMessage,
  StoryColumns,
  storyMeasures,
  StoryReading,
  TextLink,
  TextStory,
  Type,
  wideMeasures,
  widePageFrom,
} from "@slowpaper/ui";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { Image } from "expo-image";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { aboutSlowpaper } from "../about/AboutWords";
import { type Href, Link, router } from "../app-shell/Router";
import { useReduceMotion } from "../app-shell/useReduceMotion";
import { useKept } from "../app-shell/KeptStore";
import { useWhenActive } from "../app-shell/useWhenActive";
import { CodewordInPaper } from "../codeword/CodewordInPaper";
import { CrosswordInPaper, hasCrossword } from "../crossword/CrosswordInPaper";
import { type BackPageStore, backPageStore, useBackPage } from "../back-page/BackPageStore";
import { DidYouKnowInPaper } from "../did-you-know/DidYouKnowInPaper";
import {
  type DeliveryTime,
  deliveryTime,
  readerClock,
  useDeliveryDays,
  useDeliveryTime,
} from "../delivery/DeliveryTime";
import { changeTheTime } from "../delivery/DeliveryWords";
import { diagnosticsEnabled } from "../diagnostics/Diagnostics";
import { liftTapTiming, startTapTiming } from "../diagnostics/TapTimer";
import { beginEditing } from "../edit/EditSession";
import { editThisPaper, makeItYours } from "../edit/EditWords";
import { missingLines } from "../edit/SiteWords";
import { sourcesToAsk } from "../feeds/AskFeeds";
import { morningNotification } from "../notification/MorningNotification";
import { type OwnPaperStore, ownPaperStore, useOwnPaper } from "../own/OwnPaperStore";
import { ParkedInPaper } from "../parked/ParkedInPaper";
import { readTitles } from "../parked/PageTitle";
import { parkedFor, type ParkedStore, parkedStore, useParked } from "../parked/ParkedStore";
import { parkedPages } from "../parked/ParkedWords";
import { type PhoneCalendar, phoneCalendar } from "../your-day/PhoneCalendar";
import { YourDayInPaper } from "../your-day/YourDayInPaper";
import { type YourDayStore, yourDayStore } from "../your-day/YourDayStore";
import { yourDayTitle } from "../your-day/YourDayWords";
import type { ReadPaper } from "../shelf/ChosenPaper";
import { ownPaperKeptAside, readAnotherPaper } from "../shelf/ShelfWords";
import { SudokuInPaper } from "../sudoku/SudokuInPaper";
import { rememberEdition } from "./CurrentEdition";
import { EndDrawing } from "./EndDrawing";
import { firstEdition, type FirstEdition } from "./FirstEdition";
import { liveDependencies } from "./LiveDependencies";
import { type EditionDependencies, type EditionNotice, isOutOfDate, type PrintedNow } from "./OpenEdition";
import { useEdition } from "./useEdition";
import { useKeptPlace } from "./useKeptPlace";
import { useScrollsToTop } from "./useScrollsToTop";
import {
  beingPrinted,
  colophon,
  dailyCornerLabel,
  indexDetail,
  inBriefLabel,
  indexLabel,
  longDate,
  moonLine,
  notArrived,
  lateLine,
  nothingTodayLine,
  offlineLine,
  openingLine,
  pageLine,
  pressesJammed,
  printNowWords,
  quietEdition,
  yearDayLine,
} from "./Words";

function storyHref(story: PrintedStory): Href {
  return { pathname: "/story/[key]", params: { key: story.key } };
}

function Picture({ uri }: { uri: string }): React.JSX.Element {
  return <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />;
}

/** Where a story stands on the page, which decides how large it is and where its picture goes. */
type StoryPlace = "lead" | "sectionLead" | "across" | "pictureBeside" | "inBrief";

/** Tells the tap timer when the finger lifts. In a browser a link given any `onPress` loads the whole page anew. */
const timedLift: Pick<ComponentProps<typeof Link>, "onPress"> = diagnosticsEnabled && Platform.OS !== "web"
  ? {
      onPress: ({ nativeEvent }) => {
        if ("timestamp" in nativeEvent) {
          liftTapTiming(nativeEvent.timestamp);
        }
      },
    }
  : {};

/** What every story hands to its component: its words, and how a tap opens its Article view. */
function openingStory(story: PrintedStory, reduceMotion: boolean) {
  return {
    headline: story.headline,
    headlineScale: story.headlineScale,
    source: story.source,
    onPressIn: startTapTiming,
    wrapLink: (pressable: ReactElement) => (
      <Link href={storyHref(story)} {...timedLift} asChild>
        {pressable}
      </Link>
    ),
    wrapZoomSource: reduceMotion ? undefined : (source: ReactElement) => <Link.AppleZoom>{source}</Link.AppleZoom>,
  };
}

/** A story across the page, in the direction and voice of its own language. */
function Story(props: { story: PrintedStory; reduceMotion: boolean; place: StoryPlace }): React.JSX.Element {
  return (
    <StoryReading {...props.story.reading}>
      <StoryInTemplate {...props} />
    </StoryReading>
  );
}

/**
 * A story in the template its place and content earned. A tap opens its Article view, which grows out of its
 * picture or headline unless the reader asked for less motion.
 */
function StoryInTemplate({
  story,
  reduceMotion,
  place,
}: {
  story: PrintedStory;
  reduceMotion: boolean;
  place: StoryPlace;
}): React.JSX.Element {
  const opening = openingStory(story, reduceMotion);
  if (place === "inBrief") {
    return <Brief {...opening} />;
  }
  const image = story.imageUrl;
  const renderImage = image === null ? undefined : (): ReactNode => <Picture uri={image} />;
  const common = { ...opening, standfirst: story.standfirst ?? undefined };
  const section = story.section ?? undefined;
  if (place === "lead") {
    return <LeadStory {...common} section={section} renderImage={renderImage} />;
  }
  if (place === "sectionLead") {
    return <SectionLead {...common} renderImage={renderImage} />;
  }
  if (renderImage === undefined) {
    return <TextStory {...common} section={section} />;
  }
  return place === "pictureBeside" ? (
    <SectionStory {...common} section={section} renderImage={renderImage} />
  ) : (
    <PictureStory {...common} section={section} renderImage={renderImage} />
  );
}

/** A story in one of several columns, in the direction and voice of its own language. */
function StoryInColumn({ story, reduceMotion }: { story: PlacedStory; reduceMotion: boolean }): React.JSX.Element {
  const { imageUrl, pictureHeight } = story;
  return (
    <StoryReading {...story.reading}>
      <ColumnStory
        {...openingStory(story, reduceMotion)}
        section={story.section ?? undefined}
        standfirst={story.standfirst ?? undefined}
        picture={
          imageUrl === null || pictureHeight === null
            ? undefined
            : { height: pictureHeight, render: () => <Picture uri={imageUrl} /> }
        }
      />
    </StoryReading>
  );
}

/** On a wide page, a story across several columns, in the direction and voice of its own language. */
function StoryAcross({
  placed,
  size,
  context,
}: {
  placed: PlacedAcross;
  size: AcrossStorySize;
  context: RowContext;
}): React.JSX.Element {
  const { story, picture, textWidth } = placed;
  const { imageUrl } = story;
  return (
    <StoryReading {...story.reading}>
      <AcrossStory
        {...openingStory(story, context.reduceMotion)}
        size={size}
        section={story.section ?? undefined}
        standfirst={story.standfirst ?? undefined}
        textWidth={textWidth}
        picture={
          imageUrl === null || picture === null ? undefined : { ...picture, render: () => <Picture uri={imageUrl} /> }
        }
        gap={context.page.columnGap}
      />
    </StoryReading>
  );
}

/** The paper's width between its margins and the room between its columns, for this window and text size. */
type Page = { width: number; columnGap: number; isWide: boolean; fontScale: number };

function usePage(): Page {
  const { width, fontScale } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const { margin, columnGap } = paperSpacing(width);
  const room = Math.min(width - left - right, paperMeasure) - 2 * margin;
  return width < widePageFrom
    ? { width: room, columnGap, isWide: false, fontScale }
    : { width: paperWidth(room, columnGap, fontScale, wideMeasures.longestLine), columnGap, isWide: true, fontScale };
}

/** What stands across the paper, between its margins. */
function Column({ children }: { children: ReactNode }): React.JSX.Element {
  return <View style={[styles.column, { width: usePage().width }]}>{children}</View>;
}

/**
 * In development and TestFlight builds, a long press on the masthead opens the diagnostics screen
 * (spec 005, decision 6). It changes nothing a reader sees or hears: VoiceOver still reads the masthead.
 */
function DiagnosticsDoor({ children }: { children: ReactNode }): React.JSX.Element {
  if (!diagnosticsEnabled) {
    return <>{children}</>;
  }
  return (
    <Pressable accessible={false} onLongPress={() => router.push("/diagnostics")} testID="diagnostics-door">
      {children}
    </Pressable>
  );
}

type EndLinks = Pick<ColophonProps, "actions" | "invitation">;

/** Where the reader's own appointments come from: what they chose, and the phone's calendar if it has one for us. */
type Appointments = { store: YourDayStore; calendar: PhoneCalendar | null };

type RowContext = {
  page: Page;
  notice: EditionNotice;
  /** Whether this is the paper of the phone's own date, and not of the day before. */
  isTodays: boolean;
  /** The quiet links after the colophon, and "Make it yours" before them on the reader's first day. */
  endLinks: EndLinks;
  /** "Change the time", under "Next edition" (spec 010, decision 5). */
  nextAction: ColophonAction;
  /** Says the reader's own Paper was put aside and this one opened instead (spec 009, "Error"). */
  keptAside: string | null;
  /** The reader's own sources that this paper went without, and why (spec 017, item 7). */
  missing: string[];
  reduceMotion: boolean;
  backPage: BackPageStore;
  parked: ParkedStore;
  yourDay: Appointments;
  /** The paper these rows are of. */
  bundle: EditionBundle;
  onOpenSection: (sectionId: string) => void;
};

function columnsOf(columns: PlacedStory[][], { reduceMotion }: RowContext): ReactNode[][] {
  return columns.map((stories) =>
    stories.map((story) => <StoryInColumn key={story.key} story={story} reduceMotion={reduceMotion} />),
  );
}

function DayInSmall({ moon, yearDay }: { moon: MoonDay; yearDay: YearDay }): React.JSX.Element {
  return <DailyCorner label={dailyCornerLabel} facts={[moonLine(moon), yearDayLine(yearDay)]} />;
}

/** Paper widths, in points at the default text size, from which two things fit side by side at the top and the foot. */
const openingBesideDateFrom = 860;
const footBesideFrom = 600;

/** The top of a wide page: the name as large as the paper allows, and what it holds beside the date. */
function wideMasthead(page: Page, opening?: string): MastheadProps["wide"] {
  if (!page.isWide) {
    return undefined;
  }
  return {
    nameScale: Math.min(Math.max(page.width / 390, 1), 1.65),
    ...(opening !== undefined && {
      opening: { text: opening, besideDate: page.width >= openingBesideDateFrom * page.fontScale },
    }),
  };
}

/** A main story with the columns around it, a row of columns, or a story across them. */
function WideStories({ row, context }: { row: WideRow; context: RowContext }): React.JSX.Element {
  const { columnGap } = context.page;
  switch (row.kind) {
    case "main":
      return (
        <StoryColumns
          across={{
            width: row.width,
            story: <StoryAcross placed={row} size={row.page === "front" ? "lead" : "sectionLead"} context={context} />,
            under:
              row.acrossUnder === null
                ? { columns: columnsOf(row.under, context), columnWidth: row.columnWidth }
                : {
                    columns: [[<StoryAcross key="only" placed={row.acrossUnder} size="later" context={context} />]],
                    columnWidth: row.acrossUnder.width,
                  },
          }}
          columns={columnsOf(row.beside, context)}
          columnWidth={row.columnWidth}
          gap={columnGap}
        />
      );
    case "across":
      return (
        <>
          <Rule weight="thin" tone="ink" />
          <View style={styles.sectionStory}>
            <StoryAcross placed={row} size="later" context={context} />
          </View>
        </>
      );
    case "columns":
      return (
        <StoryColumns
          across={
            row.across === null
              ? undefined
              : {
                  width: row.across.width,
                  story: <Story story={row.across.story} reduceMotion={context.reduceMotion} place="across" />,
                }
          }
          columns={columnsOf(row.columns, context)}
          columnWidth={row.columnWidth}
          gap={columnGap}
        />
      );
  }
}

/** The Front Page of four columns, with the reader's day and parked pages in the last (spec 026, item 3). */
function FrontWithSide({
  row: { rows, width, side },
  context,
}: {
  row: Extract<LayoutRow, { kind: "frontWithSide" }>;
  context: RowContext;
}): React.JSX.Element {
  const { store, calendar } = context.yourDay;
  const yourDay =
    side.hasYourDay && calendar !== null
      ? [
          {
            key: "yourDay",
            content: <YourDayInPaper bundle={context.bundle} store={store} calendar={calendar} isBesideNews />,
          },
        ]
      : [];
  const pages = side.parked.map((link) => ({
    key: link.url,
    page: <ParkedInPaper link={link} store={context.parked} />,
  }));
  const story =
    side.story === null
      ? []
      : [{ key: side.story.key, content: <StoryInColumn story={side.story} reduceMotion={context.reduceMotion} /> }];
  const parked =
    pages.length === 0 ? [] : [{ key: "parked", content: <OwnPages heading={parkedSection.name} pages={pages} /> }];
  return (
    <BesideNews
      news={rows.map((row) => (
        <WideStories key={row.key} row={row} context={context} />
      ))}
      newsWidth={width}
      own={[...yourDay, ...story, ...parked]}
      ownWidth={side.width}
      gap={context.page.columnGap}
    />
  );
}

function Row({ row, context }: { row: LayoutRow; context: RowContext }): React.JSX.Element {
  switch (row.kind) {
    case "masthead":
      return (
        <Column>
          <DiagnosticsDoor>
            <Masthead
              paperName={row.paperName}
              dateLine={longDate(row.date)}
              pageLine={row.pageCount === null ? undefined : pageLine(1, row.pageCount)}
              wide={wideMasthead(
                context.page,
                // It speaks of today: until the next delivery, the paper on the device can be yesterday's.
                row.opening !== undefined && context.isTodays ? openingLine(row.opening) : undefined,
              )}
            />
          </DiagnosticsDoor>
          {context.notice === null ? null : (
            <Type role="credit" tone="muted" style={[styles.notice, context.page.isWide && styles.aboveRule]}>
              {context.notice === "late" ? lateLine(row.date) : offlineLine(row.date, context.notice === "offline")}
            </Type>
          )}
          {context.keptAside === null ? null : (
            <Type role="credit" tone="muted" style={[styles.notice, context.page.isWide && styles.aboveRule]}>
              {context.keptAside}
            </Type>
          )}
        </Column>
      );
    case "opening":
      // It speaks of today: until the next delivery, the paper on the phone can be yesterday's.
      return !context.isTodays ? (
        <></>
      ) : (
        <Column>
          <OpeningLine text={openingLine(row)} />
        </Column>
      );
    case "yourDay": {
      const { store, calendar } = context.yourDay;
      return calendar === null ? (
        <></>
      ) : (
        <Column>
          <YourDayInPaper bundle={context.bundle} store={store} calendar={calendar} />
        </Column>
      );
    }
    case "main":
    case "columns":
    case "across":
      return (
        <Column>
          <WideStories row={row} context={context} />
        </Column>
      );
    case "frontWithSide":
      return (
        <Column>
          <FrontWithSide row={row} context={context} />
        </Column>
      );
    case "foot": {
      const { width, fontScale } = context.page;
      const beside = width >= footBesideFrom * fontScale;
      const daysWidth = beside ? Math.min(Math.floor(width * 0.36), 360) : width;
      const indexWidth = beside ? width - daysWidth - space.xl : width;
      const { size, maxScale } = storyMeasures.brief;
      const perLine = namesPerLine(
        row.sections.map(({ name }) => name),
        {
          width: indexWidth,
          gap: sectionIndexEntry.gap,
          narrowest: sectionIndexEntry.narrowest * Math.max(fontScale, 1),
          size: size * Math.min(fontScale, maxScale),
        },
      );
      return (
        <Column>
          <View style={styles.foot}>
            <Rule weight="double" tone="ink" />
            <View style={[styles.footRow, beside && styles.footBeside]}>
              {/* Native views of their own, so that VoiceOver reads the whole index before the day in small. */}
              <View collapsable={false} style={{ width: indexWidth }}>
                <SectionIndexRow
                  label={indexLabel}
                  sections={row.sections.map((section) => ({
                    id: section.sectionId,
                    name: section.name,
                    detail: indexDetail(section),
                  }))}
                  width={indexWidth}
                  perLine={perLine}
                  onOpen={context.onOpenSection}
                />
              </View>
              <View collapsable={false} style={{ width: daysWidth }}>
                <DayInSmall moon={row.moon} yearDay={row.yearDay} />
              </View>
            </View>
          </View>
        </Column>
      );
    }
    case "lead":
      return (
        <Column>
          <View style={styles.lead}>
            <Story story={row.story} reduceMotion={context.reduceMotion} place="lead" />
          </View>
        </Column>
      );
    case "dailyCorner":
      return (
        <Column>
          <DayInSmall moon={row.moon} yearDay={row.yearDay} />
        </Column>
      );
    case "sectionIndex":
      return (
        <Column>
          <SectionIndex
            label={indexLabel}
            sections={row.sections.map((section) => ({
              id: section.sectionId,
              name: section.name,
              detail: indexDetail(section),
            }))}
            onOpen={context.onOpenSection}
          />
        </Column>
      );
    case "sectionHead":
      return (
        <Column>
          <SectionHead name={row.name} pageLine={pageLine(row.page, row.pageCount)} />
        </Column>
      );
    case "sectionLead":
      return (
        <Column>
          <View style={styles.sectionStory}>
            <Story story={row.story} reduceMotion={context.reduceMotion} place="sectionLead" />
          </View>
        </Column>
      );
    case "story":
      return (
        <Column>
          <Rule />
          <View style={styles.sectionStory}>
            <Story
              story={row.story}
              reduceMotion={context.reduceMotion}
              place={row.beside ? "pictureBeside" : "across"}
            />
          </View>
        </Column>
      );
    case "parkedLink":
      return (
        <Column>
          <Rule />
          <View style={styles.sectionStory}>
            <ParkedInPaper key={row.link.url} link={row.link} store={context.parked} />
          </View>
        </Column>
      );
    case "briefs":
      return (
        <Column>
          <InBrief label={inBriefLabel}>
            {row.stories.map((story) => (
              <Story key={story.key} story={story} reduceMotion={context.reduceMotion} place="inBrief" />
            ))}
          </InBrief>
        </Column>
      );
    case "nothingToday":
      return (
        <Column>
          <View style={styles.nothingToday}>
            <QuietLine text={nothingTodayLine(row.sections)} />
          </View>
        </Column>
      );
    case "quietEdition":
      return (
        <Column>
          <StateMessage title={quietEdition.title} body={quietEdition.body(row.parkedCount)} />
        </Column>
      );
    case "crossword":
      return (
        <Column>
          <CrosswordInPaper date={paperDay(context.bundle)} width={context.page.width} store={context.backPage} />
        </Column>
      );
    case "sudoku":
      return (
        <Column>
          <SudokuInPaper date={paperDay(context.bundle)} width={context.page.width} store={context.backPage} />
        </Column>
      );
    case "codeword":
      return (
        <Column>
          <CodewordInPaper date={paperDay(context.bundle)} width={context.page.width} store={context.backPage} />
        </Column>
      );
    case "didYouKnow":
      return (
        <Column>
          <DidYouKnowInPaper bundle={context.bundle} store={context.backPage} />
        </Column>
      );
    case "end": {
      const words = colophon(row);
      return (
        <Column>
          <Colophon
            paperName={row.paperName}
            drawing={<EndDrawing />}
            line={words.line}
            nextLine={words.nextLine}
            nextAction={context.nextAction}
            detail={row.storyCount === 0 ? undefined : words.detail}
            notes={context.missing}
            {...context.endLinks}
          />
        </Column>
      );
    }
  }
}

/** "Print a paper now", with what came of it under it when no paper did. */
function usePrintNow(
  bundle: EditionBundle,
  parked: ParkedStore,
  { printNow, show }: Pick<ReturnType<typeof useEdition>, "printNow" | "show">,
): ColophonAction {
  const [outcome, setOutcome] = useState<
    "idle" | "printing" | "stillWaiting" | Exclude<PrintedNow["outcome"], "printed">
  >("idle");
  const print = async (): Promise<void> => {
    setOutcome("printing");
    const isWaiting = waitingLinks(parked.current()).length > 0;
    const printed = await printNow(bundle, isWaiting);
    if (printed.outcome !== "printed") {
      const why = printed.outcome === "nothingNew" && isWaiting ? "stillWaiting" : printed.outcome;
      setOutcome(why);
      AccessibilityInfo.announceForAccessibility(printNowWords[why]);
      return;
    }
    try {
      await parked.change((current) => printWaiting(current, printed.bundle));
    } catch (cause) {
      console.error("Which parked pages were printed could not be saved", cause);
    }
    AccessibilityInfo.announceForAccessibility(printNowWords.printed);
    show(printed.bundle);
  };
  if (outcome === "printing") {
    return { label: printNowWords.printing, onPress: () => undefined };
  }
  return {
    label: printNowWords.action,
    onPress: () => void print(),
    ...(outcome !== "idle" && { note: printNowWords[outcome] }),
  };
}

function PrintedEdition({
  bundle: printed,
  notice,
  isTodays,
  own,
  delivery,
  first,
  backPage,
  parked,
  yourDay,
  isOver,
  printing,
}: {
  bundle: EditionBundle;
  notice: EditionNotice;
  isTodays: boolean;
  own: OwnPaperStore;
  delivery: DeliveryTime;
  first: FirstEdition;
  backPage: BackPageStore;
  parked: ParkedStore;
  yourDay: Appointments;
  /** Whether the next paper has come since this one, which is then about to take its place. */
  isOver: () => boolean;
  printing: Pick<ReturnType<typeof useEdition>, "printNow" | "show">;
}): React.JSX.Element {
  // A new delivery time or timezone moves "Next edition" at once; the Edition itself stays (spec 010, item 6).
  const time = useDeliveryTime(delivery);
  const days = useDeliveryDays(delivery);
  const bundle = useMemo(() => retime(printed, readerClock(time, days)), [printed, time, days]);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const list = useRef<FlashListRef<LayoutRow>>(null);
  const scrollsToTop = useScrollsToTop();
  const reduceMotion = useReduceMotion();
  const page = usePage();
  const kept = useParked(parked);
  const hasYourDayOn = useKept(yourDay.store).isOn;
  const { prints } = useBackPage(backPage);
  // No hook from here to the rows: React Compiler would lay the paper out again each time a story opens over it.
  const layout: LayoutOptions = {
    width: page.width,
    columnGap: page.columnGap,
    fontScale: page.fontScale,
    smallPicture: { width: smallPictureSize + space.l, aboveFrom: singleColumnFontScale },
    measures: storyMeasures,
    ...(page.isWide && { wide: wideMeasures }),
  };
  // A paper that fills in for today's takes nothing new: what waits is for today's.
  const fillsIn = notice === "late" || notice === "offlineOlder";
  // Without permission there is no day to print, and so no column for it.
  const hasYourDay = hasYourDayOn && yourDay.calendar?.permission() === "allowed";
  const laidOut = layoutEdition(bundle, layout, parkedFor(kept, bundle, fillsIn), hasYourDay);
  const rows = withBackPage(laidOut, [
    ...(prints.crossword && hasCrossword(paperDay(bundle)) ? (["crossword"] as const) : []),
    ...(prints.sudoku ? (["sudoku"] as const) : []),
    ...(prints.codeword ? (["codeword"] as const) : []),
    ...(prints.didYouKnow ? (["didYouKnow"] as const) : []),
  ]);

  const { onScroll, letGo } = useKeptPlace(list, { rows, layout }, width, insets.top);

  const onOpenSection = (sectionId: string): void => {
    const index = rows.findIndex((row) => row.kind === "sectionHead" && row.sectionId === sectionId);
    if (index >= 0) {
      letGo();
      // FlashList adds viewOffset to the target, so a negative offset leaves the head clear of the status bar.
      list.current?.scrollToIndex({ index, animated: true, viewOffset: -(insets.top + space.m) });
    }
  };
  const ownPaper = useOwnPaper(own);
  const printNow = usePrintNow(bundle, parked, printing);
  const context: RowContext = {
    page,
    notice,
    isTodays,
    endLinks: endLinks(
      bundle.paper.id,
      ownPaper !== null,
      first.isFirst(bundle.date),
      printNow,
      yourDay.calendar !== null,
    ),
    nextAction: { label: changeTheTime, onPress: openDeliveryTime },
    keptAside: own.keptAside()?.from === bundle.paper.id ? ownPaperKeptAside(bundle.paper.name) : null,
    missing: missingLines(bundle.paper.rules?.sources ?? []),
    reduceMotion,
    backPage,
    parked,
    yourDay,
    bundle,
    onOpenSection,
  };

  useEffect(() => {
    rememberEdition(bundle);
  }, [bundle]);
  useEffect(() => first.printed(bundle.date), [first, bundle.date]);
  useWhenActive(() => {
    void readTitles(parked);
    if (!fillsIn && !isOver()) {
      parked
        .change((current) => printParked(current, bundle))
        .catch((cause: unknown) => {
          console.error("Which parked pages were printed could not be saved", cause);
        });
    }
  }, fillsIn);

  return (
    <PaperScreen>
      <FlashList
        ref={list}
        data={rows}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.kind}
        renderItem={({ item }) => <Row row={item} context={context} />}
        scrollsToTop={scrollsToTop}
        onScroll={onScroll}
        onScrollBeginDrag={letGo}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      />
    </PaperScreen>
  );
}

/** The date of the paper the reader is waiting for: until their delivery time that is still yesterday's. */
function dateOfThePaper(clock: DeliveryClock, now: number): string {
  return editionDate(lastDelivery(clock, now), clock.timezone);
}

function Notice({
  paperName,
  delivery,
  title,
  body,
  action,
  after,
}: {
  /** For the masthead before an Edition has arrived (spec 004, item 3). */
  paperName: string;
  delivery: DeliveryTime;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
  /** A quiet link under the message. */
  after?: { label: string; onPress: () => void };
}): React.JSX.Element {
  const [date] = useState(() => dateOfThePaper(readerClock(delivery.current(), delivery.days()), Date.now()));
  const page = usePage();
  return (
    <PaperScreen>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Column>
          <Masthead paperName={paperName} dateLine={longDate(date)} wide={wideMasthead(page)} />
          <View style={styles.reading}>
            {title.length === 0 ? null : <StateMessage title={title} body={body} action={action} />}
            {after === undefined ? null : (
              <View style={styles.after}>
                <TextLink {...after} align="centre" />
              </View>
            )}
          </View>
        </Column>
      </ScrollView>
    </PaperScreen>
  );
}

/** How long a paper may take before the page says that it is being printed; a saved one is there well before. */
export const beingPrintedAfterMs = 500;

/** The page of a paper that is on its way. One with sites the reader added takes seconds, so it says what it waits for. */
function OnItsWay({
  paperName,
  delivery,
  asksSites,
}: {
  paperName: string;
  delivery: DeliveryTime;
  asksSites: boolean;
}): React.JSX.Element {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), beingPrintedAfterMs);
    return () => clearTimeout(timer);
  }, []);
  const words = isSlow && asksSites ? beingPrinted : { title: "", body: "" };
  return <Notice paperName={paperName} delivery={delivery} {...words} />;
}

/**
 * The links at the end of the Edition: another paper (spec 007, item 6), the editor (spec 009, item 1), the parked
 * pages and, on a phone with a calendar for us, Your day (spec 021, steps 1 and 2) and About Slowpaper (spec 012, item 2).
 * A Starter Paper is copied on the first edit, so it offers the editor only until the reader has a Paper of their own
 * (decision 11), which can be printed at any time. On the reader's first day the editor comes first, under "Make it
 * yours" (spec 012, item 4).
 */
export function endLinks(
  paperId: string,
  hasOwnPaper: boolean,
  isFirstEdition: boolean,
  printNow: ColophonAction,
  hasCalendar: boolean,
): EndLinks {
  const another = { label: readAnotherPaper, onPress: openShelf };
  const parked = { label: parkedPages, onPress: () => router.push("/parked") };
  const day = { label: yourDayTitle, onPress: () => router.push("/your-day") };
  const yours = hasCalendar ? [parked, day] : [parked];
  if (paperId !== ownPaperId && hasOwnPaper) {
    return { actions: [another, ...yours, about] };
  }
  const from = paperId === ownPaperId ? undefined : paperId;
  const edit = { label: editThisPaper, onPress: () => openEditor(from) };
  return isFirstEdition && paperId !== ownPaperId
    ? { invitation: { ...makeItYours, action: edit }, actions: [another, ...yours, about] }
    : { actions: [...(paperId === ownPaperId ? [printNow] : []), another, edit, ...yours, about] };
}

/** About Slowpaper, with the way to write to the editor (spec 012, item 2). */
const about: ColophonAction = { label: aboutSlowpaper, onPress: () => router.push("/about") };

function openEditor(from: string | undefined): void {
  beginEditing(from);
  router.push("/edit");
}

function openDeliveryTime(): void {
  router.push("/delivery-time");
}

/** The shelf, opened from the end of the Edition to read another paper (spec 007, item 6). */
function openShelf(): void {
  router.push("/shelf");
}

const appointments: Appointments = { store: yourDayStore, calendar: phoneCalendar };

/** Today's Edition of the chosen Paper from its masthead to its end, or the calm message that stands in for it. */
export function EditionScreen({
  paper,
  dependencies,
  own = ownPaperStore,
  delivery = deliveryTime,
  first = firstEdition,
  backPage = backPageStore,
  parked = parkedStore,
  yourDay = appointments,
}: {
  paper: ReadPaper;
  /** Where the Edition comes from; tests pass their own. */
  dependencies?: () => EditionDependencies;
  /** The reader's own Paper; tests pass their own. */
  own?: OwnPaperStore;
  /** The reader's delivery time; tests pass their own. */
  delivery?: DeliveryTime;
  /** Which day was the reader's first; tests pass their own. */
  first?: FirstEdition;
  /** What the back page prints and the reader's letters; tests pass their own. */
  backPage?: BackPageStore;
  /** The pages the reader parked; tests pass their own. */
  parked?: ParkedStore;
  /** The reader's appointments; tests pass their own. */
  yourDay?: Appointments;
}): React.JSX.Element {
  const live = useCallback(() => liveDependencies(paper.id), [paper.id]);
  const current = dependencies ?? live;
  const { state, today, retry, printNow, show } = useEdition(current);
  useEffect(() => {
    if (state.kind !== "loading") {
      morningNotification?.editionSettled();
    }
  }, [state]);
  // The messages are keyed by the delivery asked for: past the next delivery time they carry the next paper's date.
  switch (state.kind) {
    case "loading": {
      const ownPaper = paper.id === ownPaperId ? own.current()?.paper : undefined;
      const asksSites = ownPaper !== undefined && sourcesToAsk(ownPaper).length > 0;
      return <OnItsWay paperName={paper.name} delivery={delivery} asksSites={asksSites} />;
    }
    case "ready":
      // Another Edition starts at its masthead, not where the reader left the last one.
      return (
        <PrintedEdition
          key={state.bundle.edition.cutoff}
          bundle={state.bundle}
          notice={state.notice}
          isTodays={paperDay(state.bundle) === today}
          own={own}
          delivery={delivery}
          first={first}
          backPage={backPage}
          parked={parked}
          yourDay={yourDay}
          isOver={() => isOutOfDate(state.bundle, current())}
          printing={{ printNow, show }}
        />
      );
    case "error":
      return (
        <Notice
          key={state.delivery}
          paperName={paper.name}
          delivery={delivery}
          title={pressesJammed.title}
          body={pressesJammed.body}
          action={{ label: pressesJammed.action, onPress: retry }}
          after={about}
        />
      );
    case "notArrived":
      return (
        <Notice
          key={state.delivery}
          paperName={paper.name}
          delivery={delivery}
          title={notArrived.title}
          body={notArrived.body}
        />
      );
  }
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  column: { alignSelf: "center" },
  foot: { marginTop: space.xl, gap: space.m },
  footRow: { gap: space.xl },
  footBeside: { flexDirection: "row" },
  notice: { textAlign: "center", marginTop: space.m },
  aboveRule: { marginBottom: space.m },
  lead: { paddingVertical: space.l },
  reading: { width: "100%", maxWidth: articleMeasure, alignSelf: "center" },
  after: { marginTop: space.l },
  nothingToday: { marginTop: space.xl },
  sectionStory: { paddingVertical: space.l },
});
