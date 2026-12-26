import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";

export type SectionStoryProps = StoryOpening & {
  headline: string;
  standfirst?: string;
  /** The most lines the standfirst takes. */
  summaryLines?: number;
  source: string;
  renderImage: () => ReactNode;
};

/** One of a Section's later stories, with its small picture beside the text (docs/specs/016-a-warmer-paper.md, item 3). */
export function SectionStory({
  headline,
  standfirst,
  summaryLines,
  source,
  renderImage,
  wrapZoomSource,
  ...opening
}: SectionStoryProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} {...opening}>
      <View style={styles.row}>
        <View style={styles.text}>
          <Type role="headline">{headline}</Type>
          {standfirst ? (
            <Type role="summary" numberOfLines={summaryLines}>
              {standfirst}
            </Type>
          ) : null}
          <Type role="credit" tone="muted">
            {source}
          </Type>
        </View>
        {zoomSource(<ImageWell small>{renderImage()}</ImageWell>, wrapZoomSource)}
      </View>
    </StoryLink>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space.l },
  text: { flex: 1, gap: space.s },
});
