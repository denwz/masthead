import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { ledgerLabelWidth, pressedOpacity, singleColumnFontScale, space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { Type } from "../Type";

export type DayAheadProps = {
  heading: string;
  entries: { time: string; title: string }[];
  /** In place of the entries, such as "Nothing in your calendar today." */
  empty: string;
  /** What didn't fit, such as "and 2 more". A tap anywhere in the block shows it. */
  more?: { label: string; onPress: () => void };
};

/** The reader's own appointments above the news (docs/specs/021-your-whole-morning.md, step 2). */
export function DayAhead({ heading, entries, empty, more }: DayAheadProps): React.JSX.Element {
  const isStacked = useWindowDimensions().fontScale >= singleColumnFontScale;
  return (
    <View>
      <Pressable
        accessible={false}
        disabled={more === undefined}
        onPress={more?.onPress}
        style={({ pressed }) => [styles.block, pressed && styles.pressed]}
      >
        <Type role="sectionLabel" tone="accent" accessibilityRole="header">
          {heading}
        </Type>
        {entries.length === 0 ? <Type role="summary">{empty}</Type> : null}
        {entries.map(({ time, title }, index) => (
          <View key={index} accessible accessibilityLabel={`${time}, ${title}`} style={isStacked ? null : styles.entry}>
            <Type role="byline" tone="muted" style={isStacked ? null : styles.time}>
              {time}
            </Type>
            <Type role="summary" numberOfLines={isStacked ? undefined : 1} style={isStacked ? null : styles.title}>
              {title}
            </Type>
          </View>
        ))}
        {more === undefined ? null : (
          <Type role="byline" tone="accent" accessibilityRole="button" onPress={more.onPress}>
            {more.label}
          </Type>
        )}
      </Pressable>
      <Rule />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { paddingVertical: space.m, gap: space.xs },
  pressed: { opacity: pressedOpacity },
  entry: { flexDirection: "row", alignItems: "baseline", gap: space.m },
  time: { width: ledgerLabelWidth },
  title: { flex: 1 },
});
