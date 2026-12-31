import { View } from "react-native";

import { TextLink } from "../TextLink";
import { Type } from "../Type";
import { StoryLink, type StoryLinkProps } from "./StoryLink";

export type ParkedPageProps = Pick<StoryLinkProps, "onPress"> & {
  headline: string;
  /** The publisher's own line about the page. */
  summary?: string;
  /** The site and the day it was parked, such as "nos.nl. Parked on Monday, 14 December." */
  line: string;
  /** "Keep for the next paper", which leaves the page where it is. */
  keep: { label: string; accessibilityLabel: string; onPress: () => void };
  /** Why the page didn't open or couldn't be kept, said where the reader tapped. */
  notice?: string;
};

/** A page the reader parked (docs/specs/021-your-whole-morning.md, step 1): its title, one line and its site, never a picture. */
export function ParkedPage({ headline, summary, line, keep, notice, ...opening }: ParkedPageProps): React.JSX.Element {
  return (
    <View>
      <StoryLink headline={headline} source={summary === undefined ? line : `${summary} ${line}`} {...opening}>
        <Type role="headlineBrief">{headline}</Type>
        {summary === undefined ? null : <Type role="summary">{summary}</Type>}
        <Type role="credit" tone="muted">
          {line}
        </Type>
      </StoryLink>
      <TextLink role="button" {...keep} />
      {notice === undefined ? null : <Type role="summary">{notice}</Type>}
    </View>
  );
}
