import {
  articleMeasure,
  resolveTypeRole,
  Rule,
  singleColumnFontScale,
  space,
  Type,
  typeRoles,
  usePalette,
} from "@masthead/ui";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import type { DesignSection, DesignStory } from "./Fixture";

/** The smallest a long Paper name shrinks to, so the masthead stays on one line. */
const mastheadMinimumScale = 0.75;
/** The colophon repeats the masthead smaller. The build adds a type role for it. */
const colophonMastheadScale = 0.6;
/** Story text stops growing at twice its size, so a headline never sets smaller than its text (board question 1). */
const summaryMaxScale = 2;

const masthead = resolveTypeRole("masthead");
const summary = resolveTypeRole("summary");

export function Column({ children }: { children: ReactNode }): React.JSX.Element {
  return <View style={styles.column}>{children}</View>;
}

export function Masthead({
  paperName,
  date,
  page,
}: {
  paperName: string;
  date: string;
  page?: string;
}): React.JSX.Element {
  const palette = usePalette();
  return (
    <View style={styles.masthead}>
      <Text
        accessibilityRole="header"
        adjustsFontSizeToFit
        minimumFontScale={mastheadMinimumScale}
        numberOfLines={1}
        maxFontSizeMultiplier={masthead.maxFontSizeMultiplier}
        style={[masthead.style, styles.mastheadName, { color: palette.ink }]}
      >
        {paperName}
      </Text>
      <Rule weight="thin" tone="ink" />
      <View style={styles.dateRow}>
        <Type role="dateline">{date}</Type>
        {page ? (
          <Type role="dateline" tone="muted">
            {page}
          </Type>
        ) : null}
      </View>
      <Rule />
    </View>
  );
}

function ImageWell(): React.JSX.Element {
  const palette = usePalette();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.image, { backgroundColor: palette.imageWash }]}
    />
  );
}

function Summary({ children }: { children: string }): React.JSX.Element {
  const palette = usePalette();
  return (
    <Text maxFontSizeMultiplier={summaryMaxScale} style={[summary.style, { color: palette.ink }]}>
      {children}
    </Text>
  );
}

function StoryLink({ story, children }: { story: DesignStory; children: ReactNode }): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${story.headline}. ${story.source}`}
      style={({ pressed }) => [styles.story, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

export function LeadStory({ story }: { story: DesignStory }): React.JSX.Element {
  return (
    <StoryLink story={story}>
      {story.hasImage ? <ImageWell /> : null}
      <Type role="headlineLead" style={styles.afterImage}>
        {story.headline}
      </Type>
      {story.standfirst ? <Type role="standfirst">{story.standfirst}</Type> : null}
      <Type role="credit" tone="muted">
        {story.source}
      </Type>
    </StoryLink>
  );
}

/** A picture story, a text story or a brief, from what the story has (spec 004, item 5). */
export function Story({ story }: { story: DesignStory }): React.JSX.Element {
  const isBrief = !story.standfirst;
  return (
    <StoryLink story={story}>
      {story.hasImage ? <ImageWell /> : null}
      <Type role={isBrief ? "headlineBrief" : "headline"}>{story.headline}</Type>
      {story.standfirst ? <Summary>{story.standfirst}</Summary> : null}
      <Type role="credit" tone="muted">
        {story.source}
      </Type>
    </StoryLink>
  );
}

/** Two stories to a row, one from the single-column text size. */
export function StoryRows({ stories }: { stories: DesignStory[] }): React.JSX.Element {
  const { fontScale } = useWindowDimensions();
  const perRow = fontScale >= singleColumnFontScale ? 1 : 2;
  const rows: DesignStory[][] = [];
  for (let start = 0; start < stories.length; start += perRow) {
    rows.push(stories.slice(start, start + perRow));
  }
  return (
    <View>
      {rows.map((row, index) => (
        <View key={row.map((story) => story.id).join("+")}>
          {index > 0 ? <Rule /> : null}
          <View style={styles.row}>
            {row.map((story) => (
              <View key={story.id} style={styles.cell}>
                <Story story={story} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

export function SectionIndex({
  sections,
  onOpen,
}: {
  sections: DesignSection[];
  onOpen: (sectionId: string) => void;
}): React.JSX.Element {
  return (
    <View style={styles.index}>
      <Rule weight="heavy" tone="ink" />
      <Type role="sectionLabel" tone="accent" accessibilityRole="header" style={styles.indexLabel}>
        In this edition
      </Type>
      {sections.map((section) => {
        const detail =
          section.stories.length === 0
            ? `Quiet today, page ${section.page}`
            : `${section.stories.length} stories, page ${section.page}`;
        return (
          <View key={section.id}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`${section.name}. ${detail}`}
              onPress={() => onOpen(section.id)}
              style={({ pressed }) => [styles.indexRow, pressed && styles.pressed]}
            >
              <Type role="headline">{section.name}</Type>
              <Type role="credit" tone="muted">
                {detail}
              </Type>
            </Pressable>
            <Rule />
          </View>
        );
      })}
    </View>
  );
}

export function SectionHead({ section, pageCount }: { section: DesignSection; pageCount: number }): React.JSX.Element {
  return (
    <View style={styles.sectionHead}>
      <Rule weight="heavy" tone="ink" />
      <View style={styles.sectionTitleRow}>
        <Type role="sectionTitle" accessibilityRole="header">
          {section.name}
        </Type>
        <Type role="credit" tone="muted">
          {`Page ${section.page} of ${pageCount}`}
        </Type>
      </View>
    </View>
  );
}

/** Why a Section is empty: nothing arrived, or the Front Page took its stories (board question 2). */
export function quietLine(section: DesignSection): string {
  if (section.onFrontPage === 1) {
    return `Quiet day in ${section.name}. Its one story today is on the front page.`;
  }
  if (section.onFrontPage > 1) {
    return `Quiet day in ${section.name}. Its ${section.onFrontPage} stories today are on the front page.`;
  }
  return `Quiet day in ${section.name}. Nothing from your sources since yesterday.`;
}

export function SectionStories({ section }: { section: DesignSection }): React.JSX.Element {
  if (section.stories.length === 0) {
    return (
      <Type role="standfirst" tone="muted" style={styles.quiet}>
        {quietLine(section)}
      </Type>
    );
  }
  return (
    <View>
      {section.stories.map((story, index) => (
        <View key={story.id}>
          {index > 0 ? <Rule /> : null}
          <View style={styles.sectionStory}>
            <Story story={story} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function Colophon({
  paperName,
  shortDate,
  nextEdition,
  detail,
}: {
  paperName: string;
  shortDate: string;
  nextEdition: string;
  detail?: string;
}): React.JSX.Element {
  const palette = usePalette();
  return (
    <View style={styles.colophon} accessibilityRole="summary">
      <Rule weight="heavy" tone="ink" />
      <View style={styles.colophonBody}>
        <Text
          maxFontSizeMultiplier={masthead.maxFontSizeMultiplier}
          style={[
            masthead.style,
            { fontSize: typeRoles.masthead.size * colophonMastheadScale, color: palette.ink },
            styles.centred,
          ]}
        >
          {paperName}
        </Text>
        <Type role="headline" style={[styles.centred, styles.colophonLine]}>
          {`That's the paper for ${shortDate}.`}
        </Type>
        <Type role="standfirst" style={styles.centred}>
          {`Next edition ${nextEdition}.`}
        </Type>
        {detail ? (
          <Type role="credit" tone="muted" style={[styles.centred, styles.colophonLine]}>
            {detail}
          </Type>
        ) : null}
      </View>
    </View>
  );
}

export function StateMessage({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
}): React.JSX.Element {
  const palette = usePalette();
  return (
    <View style={styles.state}>
      <Type role="sectionTitle" accessibilityRole="header" style={styles.centred}>
        {title}
      </Type>
      <Type role="standfirst" style={styles.centred}>
        {body}
      </Type>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          style={({ pressed }) => [styles.button, { backgroundColor: palette.accent }, pressed && styles.pressed]}
        >
          <Type role="sectionLabel" tone="paper">
            {action.label}
          </Type>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { width: "100%", maxWidth: articleMeasure, paddingHorizontal: space.l },
  masthead: { paddingTop: space.xl, gap: space.s },
  mastheadName: { textAlign: "center" },
  dateRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: space.l },
  image: { width: "100%", aspectRatio: 3 / 2 },
  story: { gap: space.s },
  afterImage: { marginTop: space.xs },
  pressed: { opacity: 0.6 },
  row: { flexDirection: "row", gap: space.l, paddingVertical: space.l },
  cell: { flex: 1 },
  index: { marginTop: space.xl },
  indexLabel: { marginTop: space.m, marginBottom: space.xs },
  indexRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    columnGap: space.l,
    paddingVertical: space.m,
    minHeight: 44,
  },
  sectionHead: { marginTop: space.xxl, gap: space.s },
  sectionTitleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    columnGap: space.l,
  },
  sectionStory: { paddingVertical: space.l },
  quiet: { paddingVertical: space.l },
  colophon: { marginTop: space.xxl },
  colophonBody: { alignItems: "center", gap: space.s, paddingTop: space.xxl, paddingBottom: space.xxl * 2 },
  colophonLine: { marginTop: space.l },
  centred: { textAlign: "center" },
  state: { alignItems: "center", gap: space.m, paddingTop: space.xxl * 2, paddingHorizontal: space.m },
  button: {
    marginTop: space.l,
    minHeight: 44,
    paddingHorizontal: space.xl,
    justifyContent: "center",
    borderRadius: 2,
  },
});
