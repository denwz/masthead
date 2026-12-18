import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import { space } from "../../tokens/Layout";
import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";

export type LeadStoryProps = StoryOpening & {
  headline: string;
  standfirst?: string;
  source: string;
  renderImage?: () => ReactNode;
};

export function LeadStory({
  headline,
  standfirst,
  source,
  renderImage,
  wrapZoomSource,
  ...opening
}: LeadStoryProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} {...opening}>
      {renderImage ? zoomSource(<ImageWell>{renderImage()}</ImageWell>, wrapZoomSource) : null}
      {zoomSource(
        <Type role="headlineLead" style={renderImage ? styles.afterImage : undefined}>
          {headline}
        </Type>,
        renderImage ? undefined : wrapZoomSource,
      )}
      {standfirst ? <Type role="standfirst">{standfirst}</Type> : null}
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}

const styles = StyleSheet.create({
  afterImage: { marginTop: space.xs },
});
