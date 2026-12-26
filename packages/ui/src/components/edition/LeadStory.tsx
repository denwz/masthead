import type { ReactNode } from "react";

import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";
import { StorySection } from "./StorySection";

export type LeadStoryProps = StoryOpening & {
  section?: string;
  headline: string;
  /** Sets the headline smaller, as a share of its size, so that a very long word stays whole. */
  headlineScale?: number;
  standfirst?: string;
  source: string;
  renderImage?: () => ReactNode;
};

export function LeadStory({
  section,
  headline,
  headlineScale,
  standfirst,
  source,
  renderImage,
  wrapZoomSource,
  ...opening
}: LeadStoryProps): React.JSX.Element {
  return (
    <StoryLink section={section} headline={headline} source={source} {...opening}>
      {renderImage ? zoomSource(<ImageWell>{renderImage()}</ImageWell>, wrapZoomSource) : null}
      <StorySection name={section} />
      {zoomSource(
        <Type role="headlineLead" sizeScale={headlineScale}>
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
