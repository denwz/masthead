import type { ReactNode } from "react";

import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink } from "./StoryLink";

export type PictureStoryProps = {
  headline: string;
  standfirst: string;
  source: string;
  renderImage: () => ReactNode;
  onPress: () => void;
};

export function PictureStory({
  headline,
  standfirst,
  source,
  renderImage,
  onPress,
}: PictureStoryProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} onPress={onPress}>
      <ImageWell>{renderImage()}</ImageWell>
      <Type role="headline">{headline}</Type>
      <Type role="summary">{standfirst}</Type>
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
