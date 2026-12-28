import { createContext, type ReactNode, useContext } from "react";

type Reading = { language: string | undefined; fromRight: boolean };

/** The paper's own words: English, from the left. */
const ours: Reading = { language: undefined, fromRight: false };
const ReadingContext = createContext(ours);

export function useStoryReading(): Reading {
  return useContext(ReadingContext);
}

export type StoryReadingProps = {
  /** A language tag, such as "tr", by which VoiceOver picks its voice; null for the phone's own. */
  language: string | null;
  fromRight: boolean;
  children: ReactNode;
};

/**
 * Around the words of one story (docs/specs/017-add-your-own-sources.md, item 5): they are read out in the story's
 * language, and stand at the side it reads from.
 */
export function StoryReading({ language, fromRight, children }: StoryReadingProps): React.JSX.Element {
  return <ReadingContext value={{ language: language ?? undefined, fromRight }}>{children}</ReadingContext>;
}

/** Around the paper's own words inside a story, such as the way on to the publisher's page. */
export function OurWords({ children }: { children: ReactNode }): React.JSX.Element {
  return <ReadingContext value={ours}>{children}</ReadingContext>;
}
