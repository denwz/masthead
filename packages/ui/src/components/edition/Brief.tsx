import type { ReactNode } from "react";

import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink } from "./StoryLink";

export type BriefProps = {
  headline: string;
  source: string;
  renderImage?: () => ReactNode;
  onPress: () => void;
};

export function Brief({ headline, source, renderImage, onPress }: BriefProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} onPress={onPress}>
      {renderImage ? <ImageWell>{renderImage()}</ImageWell> : null}
      <Type role="headlineBrief">{headline}</Type>
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
