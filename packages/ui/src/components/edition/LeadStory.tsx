import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import { space } from "../../tokens/Layout";
import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink } from "./StoryLink";

export type LeadStoryProps = {
  headline: string;
  standfirst?: string;
  source: string;
  renderImage?: () => ReactNode;
  onPress: () => void;
};

export function LeadStory({ headline, standfirst, source, renderImage, onPress }: LeadStoryProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} onPress={onPress}>
      {renderImage ? <ImageWell>{renderImage()}</ImageWell> : null}
      <Type role="headlineLead" style={renderImage ? styles.afterImage : undefined}>
        {headline}
      </Type>
      {standfirst ? <Type role="standfirst">{standfirst}</Type> : null}
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}

const styles = StyleSheet.create({
  afterImage: { marginTop: space.xs },
});
