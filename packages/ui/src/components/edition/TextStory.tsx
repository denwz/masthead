import { Type } from "../Type";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";
import { StorySection } from "./StorySection";

export type TextStoryProps = StoryOpening & {
  section?: string;
  headline: string;
  /** Sets the headline smaller, as a share of its size, so that a very long word stays whole. */
  headlineScale?: number;
  standfirst?: string;
  source: string;
};

export function TextStory({
  section,
  headline,
  headlineScale,
  standfirst,
  source,
  wrapZoomSource,
  ...opening
}: TextStoryProps): React.JSX.Element {
  return (
    <StoryLink section={section} headline={headline} source={source} {...opening}>
      <StorySection name={section} />
      {zoomSource(
        <Type role="headline" sizeScale={headlineScale}>
          {headline}
        </Type>,
        wrapZoomSource,
      )}
      {standfirst ? <Type role="summary">{standfirst}</Type> : null}
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
