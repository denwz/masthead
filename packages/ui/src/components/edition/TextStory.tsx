import { Type } from "../Type";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";

export type TextStoryProps = StoryOpening & {
  headline: string;
  standfirst: string;
  source: string;
};

export function TextStory({
  headline,
  standfirst,
  source,
  wrapZoomSource,
  ...opening
}: TextStoryProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} {...opening}>
      {zoomSource(<Type role="headline">{headline}</Type>, wrapZoomSource)}
      <Type role="summary">{standfirst}</Type>
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
