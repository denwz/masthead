import type { ReactNode } from "react";

import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";
import { StorySection } from "./StorySection";

export type ColumnStoryProps = StoryOpening & {
  section?: string;
  headline: string;
  standfirst?: string;
  /** The most lines the standfirst takes. */
  summaryLines?: number;
  source: string;
  /** Its picture, and how tall it is: the layout makes it end its column with the others. */
  picture?: { height: number; render: () => ReactNode };
};

/** A story in one of the paper's columns, set smaller than one across the page (docs/specs/016-a-warmer-paper.md, item 6). */
export function ColumnStory({
  section,
  headline,
  standfirst,
  summaryLines,
  source,
  picture,
  wrapZoomSource,
  ...opening
}: ColumnStoryProps): React.JSX.Element {
  return (
    <StoryLink section={section} headline={headline} source={source} {...opening}>
      {picture ? zoomSource(<ImageWell height={picture.height}>{picture.render()}</ImageWell>, wrapZoomSource) : null}
      <StorySection name={section} />
      {zoomSource(<Type role="headlineColumn">{headline}</Type>, picture ? undefined : wrapZoomSource)}
      {standfirst ? (
        <Type role="summaryColumn" numberOfLines={summaryLines}>
          {standfirst}
        </Type>
      ) : null}
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
