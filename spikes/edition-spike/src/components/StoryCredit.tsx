import { StyleSheet, Text } from "react-native";

import { fonts, typeScale, usePalette } from "@/design/Tokens";
import { Story } from "@/edition/Types";

export default function StoryCredit({ story }: { story: Story }): React.JSX.Element {
  const palette = usePalette();

  return (
    <Text style={[styles.credit, { color: palette.muted }]}>
      <Text style={{ color: palette.accent, fontFamily: fonts.utilityStrong }}>{story.source}</Text>
      {`  ${story.minutes} min`}
    </Text>
  );
}

const styles = StyleSheet.create({
  credit: {
    fontFamily: fonts.utility,
    fontSize: typeScale.caption,
    fontVariant: ["oldstyle-nums"],
    marginTop: 6,
  },
});
