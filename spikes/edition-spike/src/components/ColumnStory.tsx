import { StyleSheet, Text } from "react-native";

import StoryCredit from "@/components/StoryCredit";
import StoryImage from "@/components/StoryImage";
import StoryLink from "@/components/StoryLink";
import { fonts, maxTextScale, space, typeScale, usePalette } from "@/design/Tokens";
import { StoryVariant } from "@/edition/Layout";
import { Story } from "@/edition/Types";

type ColumnStoryProps = {
  story: Story;
  variant: StoryVariant;
  showImage: boolean;
  isWide: boolean;
};

export default function ColumnStory({ story, variant, showImage, isWide }: ColumnStoryProps): React.JSX.Element {
  const palette = usePalette();
  const isSecondary = variant === "secondary";

  return (
    <StoryLink story={story}>
      {showImage && story.image ? <StoryImage image={story.image} showCaption={false} /> : null}
      <Text
        style={[
          isSecondary ? (isWide ? styles.secondaryHeadline : styles.secondaryHeadlineCompact) : styles.briefHeadline,
          { color: palette.ink },
        ]}
        maxFontSizeMultiplier={maxTextScale.headline}
      >
        {story.headline}
      </Text>
      <Text style={[styles.standfirst, { color: isSecondary ? palette.ink : palette.muted }]}>
        {story.standfirst}
      </Text>
      <StoryCredit story={story} />
    </StoryLink>
  );
}

const styles = StyleSheet.create({
  secondaryHeadline: {
    fontFamily: fonts.headline,
    fontSize: typeScale.secondary,
    lineHeight: 25,
    letterSpacing: -0.2,
    marginBottom: space.xs,
  },
  secondaryHeadlineCompact: {
    fontFamily: fonts.headline,
    fontSize: typeScale.brief + 1,
    lineHeight: 22,
    marginBottom: space.xs,
  },
  briefHeadline: {
    fontFamily: fonts.headline,
    fontSize: typeScale.brief,
    lineHeight: 21,
    marginBottom: space.xs,
  },
  standfirst: {
    fontFamily: fonts.body,
    fontSize: typeScale.small,
    lineHeight: 21,
  },
});
