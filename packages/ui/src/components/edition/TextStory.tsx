import { Type } from "../Type";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";
import { StorySection } from "./StorySection";

export type TextStoryProps = StoryOpening & {
  section?: string;
  headline: string;
  standfirst?: string;
  /** The most lines the standfirst takes. */
  summaryLines?: number;
  source: string;
};

export function TextStory({
  section,
  headline,
  standfirst,
  summaryLines,
  source,
  wrapZoomSource,
  ...opening
}: TextStoryProps): React.JSX.Element {
  return (
    <StoryLink section={section} headline={headline} source={source} {...opening}>
      <StorySection name={section} />
      {zoomSource(<Type role="headline">{headline}</Type>, wrapZoomSource)}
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
