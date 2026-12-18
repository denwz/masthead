import type { ReactNode } from "react";

import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";

export type PictureStoryProps = StoryOpening & {
  headline: string;
  standfirst: string;
  source: string;
  renderImage: () => ReactNode;
};

export function PictureStory({
  headline,
  standfirst,
  source,
  renderImage,
  wrapZoomSource,
  ...opening
}: PictureStoryProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} {...opening}>
      {zoomSource(<ImageWell>{renderImage()}</ImageWell>, wrapZoomSource)}
      <Type role="headline">{headline}</Type>
      <Type role="summary">{standfirst}</Type>
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
