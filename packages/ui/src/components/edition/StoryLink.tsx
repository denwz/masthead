import type { ReactElement, ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import { useStoryReading } from "../StoryReading";
import { LinkPressable } from "../UnderPointer";

/** How a story opens. The app supplies these, so this package stays free of the router. */
export type StoryOpening = {
  /** Called when the story is tapped, unless `wrapLink` makes it a link that opens itself. */
  onPress?: () => void;
  /** Called as the finger lands, with the touch's time, so the app can prepare the story before the tap ends. */
  onPressIn?: (touchedAt: number) => void;
  /** Wraps the story's pressable, so the app can make it a router link. */
  wrapLink?: (pressable: ReactElement) => ReactNode;
  /** Wraps the element the transition grows from: the picture, or the headline when there is none. */
  wrapZoomSource?: (source: ReactElement) => ReactNode;
};

export type StoryLinkProps = Omit<StoryOpening, "wrapZoomSource"> & {
  headline: string;
  /** The story's Section, where the paper prints its name. */
  section?: string;
  source: string;
  children: ReactNode;
};

/**
 * A whole story as one link, which VoiceOver reads as its headline, its Section where it is printed, and its source in a single stop.
 * It has no pressed state: stories fill the page, so a finger that lands on one is usually about to scroll.
 */
export function StoryLink({
  headline,
  section,
  source,
  onPress,
  onPressIn,
  wrapLink,
  children,
}: StoryLinkProps): React.JSX.Element {
  const { language } = useStoryReading();
  const pressable = (
    <LinkPressable
      underlines="headline"
      accessibilityRole="link"
      accessibilityLabel={[headline, section, source].filter((part) => part !== undefined).join(". ")}
      accessibilityLanguage={language}
      onPress={onPress}
      onPressIn={onPressIn === undefined ? undefined : (event) => onPressIn(event.nativeEvent.timestamp)}
    >
      <View style={styles.story}>{children}</View>
    </LinkPressable>
  );
  return <>{wrapLink === undefined ? pressable : wrapLink(pressable)}</>;
}

/** The transition's source, wrapped by the app when it asks for one. */
export function zoomSource(source: ReactElement, wrap: StoryOpening["wrapZoomSource"]): ReactNode {
  return wrap === undefined ? source : wrap(source);
}

const styles = StyleSheet.create({
  story: { gap: space.s },
});
