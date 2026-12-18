import type { ReactNode } from "react";

import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";

export type BriefProps = StoryOpening & {
  headline: string;
  source: string;
  renderImage?: () => ReactNode;
};

export function Brief({ headline, source, renderImage, wrapZoomSource, ...opening }: BriefProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} {...opening}>
      {renderImage ? zoomSource(<ImageWell>{renderImage()}</ImageWell>, wrapZoomSource) : null}
      {zoomSource(<Type role="headlineBrief">{headline}</Type>, renderImage ? undefined : wrapZoomSource)}
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
