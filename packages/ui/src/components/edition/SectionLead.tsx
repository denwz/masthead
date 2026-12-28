import type { ReactNode } from "react";

import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";

export type SectionLeadProps = StoryOpening & {
  headline: string;
  /** Sets the headline smaller, as a share of its size, so that a very long word stays whole. */
  headlineScale?: number;
  standfirst?: string;
  source: string;
  renderImage?: () => ReactNode;
};

/** A Section's main story: its first, large, with or without a picture (docs/specs/016-a-warmer-paper.md, item 3). */
export function SectionLead({
  headline,
  headlineScale,
  standfirst,
  source,
  renderImage,
  wrapZoomSource,
  ...opening
}: SectionLeadProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} {...opening}>
      {renderImage ? zoomSource(<ImageWell>{renderImage()}</ImageWell>, wrapZoomSource) : null}
      {zoomSource(
        <Type role="headlineSection" sizeScale={headlineScale}>
          {headline}
        </Type>,
        renderImage ? undefined : wrapZoomSource,
      )}
      {standfirst ? <Type role="summary">{standfirst}</Type> : null}
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
