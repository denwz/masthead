import { Fragment } from "react";
import { StyleSheet, Text, View } from "react-native";

import ColumnStory from "@/components/ColumnStory";
import StoryCredit from "@/components/StoryCredit";
import StoryImage from "@/components/StoryImage";
import StoryLink from "@/components/StoryLink";
import { fonts, maxTextScale, space, typeScale, usePalette } from "@/design/Tokens";
import { Story } from "@/edition/Types";

type LeadStoryProps = {
  story: Story;
  rail: Story[];
  isWide: boolean;
  isFrontPage: boolean;
};

/** The lead story, with a rail of stories beside it on wide screens. */
export default function LeadStory({ story, rail, isWide, isFrontPage }: LeadStoryProps): React.JSX.Element {
  const palette = usePalette();
  const headlineSize = isWide ? typeScale.leadTablet : typeScale.lead;
  const scale = isFrontPage ? 1 : 0.82;

  return (
    <View style={[styles.row, { borderTopColor: palette.rule }, isFrontPage && styles.frontRow]}>
      <View style={styles.lead}>
        <StoryLink story={story}>
          {story.image ? <StoryImage image={story.image} showCaption /> : null}
          <Text
            style={[
              styles.headline,
              {
                color: palette.ink,
                fontSize: Math.round(headlineSize * scale),
                lineHeight: Math.round(headlineSize * scale * 1.08),
              },
            ]}
            accessibilityRole="header"
            maxFontSizeMultiplier={maxTextScale.display}
          >
            {story.headline}
          </Text>
          <Text style={[styles.standfirst, { color: palette.ink }]} maxFontSizeMultiplier={maxTextScale.headline}>{story.standfirst}</Text>
          <Text style={[styles.byline, { color: palette.muted }]}>By {story.byline}</Text>
          <StoryCredit story={story} />
        </StoryLink>
      </View>
      {rail.length > 0 ? <View style={[styles.columnRule, { backgroundColor: palette.rule }]} /> : null}
      {rail.length > 0 ? (
        <View style={styles.rail}>
          {rail.map((railStory, index) => (
            <Fragment key={railStory.id}>
              {index > 0 ? <View style={[styles.railRule, { backgroundColor: palette.rule }]} /> : null}
              <ColumnStory story={railStory} variant="secondary" showImage={false} isWide={isWide} />
            </Fragment>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: space.l,
  },
  frontRow: {
    borderTopWidth: 0,
  },
  lead: {
    flex: 2,
  },
  rail: {
    flex: 1,
    marginLeft: space.l,
  },
  columnRule: {
    width: StyleSheet.hairlineWidth,
    marginLeft: space.l,
  },
  railRule: {
    height: StyleSheet.hairlineWidth,
    marginVertical: space.l,
  },
  headline: {
    fontFamily: fonts.headlineBold,
    letterSpacing: -0.5,
    marginBottom: space.s,
  },
  standfirst: {
    fontFamily: fonts.standfirst,
    fontSize: typeScale.standfirst,
    lineHeight: 25,
    marginBottom: space.s,
  },
  byline: {
    fontFamily: fonts.utility,
    fontSize: typeScale.utility,
  },
});
