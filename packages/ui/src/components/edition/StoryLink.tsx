import type { ReactNode } from "react";
import { Pressable, StyleSheet } from "react-native";

import { pressedOpacity, space } from "../../tokens/Layout";

export type StoryLinkProps = {
  headline: string;
  source: string;
  onPress: () => void;
  children: ReactNode;
};

/** A whole story as one link, which VoiceOver reads as its headline and source in a single stop. */
export function StoryLink({ headline, source, onPress, children }: StoryLinkProps): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${headline}. ${source}`}
      onPress={onPress}
      style={({ pressed }) => [styles.story, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  story: { gap: space.s },
  pressed: { opacity: pressedOpacity },
});
