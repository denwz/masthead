import { Type } from "../Type";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";

export type BriefProps = StoryOpening & {
  headline: string;
  source: string;
};

export function Brief({ headline, source, wrapZoomSource, ...opening }: BriefProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} {...opening}>
      {zoomSource(<Type role="headlineBrief">{headline}</Type>, wrapZoomSource)}
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
