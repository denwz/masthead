import { Type } from "../Type";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";

export type BriefProps = StoryOpening & {
  headline: string;
  /** Sets the headline smaller, as a share of its size, so that a very long word stays whole. */
  headlineScale?: number;
  source: string;
};

export function Brief({ headline, headlineScale, source, wrapZoomSource, ...opening }: BriefProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} {...opening}>
      {zoomSource(
        <Type role="headlineBrief" sizeScale={headlineScale}>
          {headline}
        </Type>,
        wrapZoomSource,
      )}
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
