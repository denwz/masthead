import { Type } from "../Type";
import { StoryLink } from "./StoryLink";

export type TextStoryProps = {
  headline: string;
  standfirst: string;
  source: string;
  onPress: () => void;
};

export function TextStory({ headline, standfirst, source, onPress }: TextStoryProps): React.JSX.Element {
  return (
    <StoryLink headline={headline} source={source} onPress={onPress}>
      <Type role="headline">{headline}</Type>
      <Type role="summary">{standfirst}</Type>
      <Type role="credit" tone="muted">
        {source}
      </Type>
    </StoryLink>
  );
}
