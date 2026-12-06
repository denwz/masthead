import { Link } from "expo-router";
import { Pressable, StyleSheet } from "react-native";

import { Story } from "@/edition/Types";
import { markStoryPressIn } from "@/spike/TapTimer";

type StoryLinkProps = {
  story: Story;
  children: React.ReactNode;
};

/**
 * One focusable, tappable element per story: VoiceOver reads the headline and
 * the source as a single link, the way a reader scans a printed page.
 */
export default function StoryLink({ story, children }: StoryLinkProps): React.JSX.Element {
  return (
    <Link href={{ pathname: "/article/[id]", params: { id: story.id } }} asChild>
      <Pressable
        onPressIn={(event) => markStoryPressIn(event.nativeEvent.timestamp)}
        accessibilityRole="link"
        accessibilityLabel={`${story.headline}. ${story.source}, ${story.minutes} minute read.`}
        style={({ pressed }) => [styles.base, pressed && styles.pressed]}
      >
        {children}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  base: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
