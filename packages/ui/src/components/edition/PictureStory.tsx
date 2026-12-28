import type { ReactNode } from "react";

import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";
import { StorySection } from "./StorySection";

export type PictureStoryProps = StoryOpening & {
  section?: string;
  headline: string;
  /** Sets the headline smaller, as a share of its size, so that a very long word stays whole. */
  headlineScale?: number;
  standfirst?: string;
  /** The most lines the standfirst takes. */
  summaryLines?: number;
  source: string;
  renderImage: () => ReactNode;
};

export function PictureStory({
  section,
  headline,
  headlineScale,
  standfirst,
  summaryLines,
  source,
  renderImage,
  wrapZoomSource,
  ...opening
}: PictureStoryProps): React.JSX.Element {
  return (
    <StoryLink section={section} headline={headline} source={source} {...opening}>
      {zoomSource(<ImageWell>{renderImage()}</ImageWell>, wrapZoomSource)}
      <StorySection name={section} />
      <Type role="headline" sizeScale={headlineScale}>
        {headline}
      </Type>
      {standfirst ? (
        <Type role="summary" numberOfLines={summaryLines}>
          {standfirst}
        </Type>
      ) : null}
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
