import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { ledgerLabelWidth, pressedOpacity, singleColumnFontScale, space } from "../../tokens/Layout";
import { Rule } from "../Rule";
import { Type } from "../Type";

/** The day's weather in one line, with the mark of who made the forecast, which opens its sources. */
export type DayWeather = {
  line: string;
  /** The line is not the forecast yet. Its room is kept free, so that nothing moves when the forecast comes. */
  isOnItsWay?: boolean;
  mark: string;
  markLabel: string;
  onOpenSources: () => void;
  /** Why the sources didn't open. */
  notice?: string;
};

export type DayAheadProps = {
  heading: string;
  weather?: DayWeather;
  entries: { time: string; title: string }[];
  /** In place of the entries, such as "Nothing in your calendar today." Without it there is the weather alone. */
  empty?: string;
  /** What didn't fit, such as "and 2 more". A tap anywhere in the block shows it. */
  more?: { label: string; onPress: () => void };
  /** In the reader's own column beside the news, under a larger heading, where a long title takes a second line. */
  isBesideNews?: boolean;
};

function WeatherLine({ weather, isStacked }: { weather: DayWeather; isStacked: boolean }): React.JSX.Element {
  const isHere = weather.isOnItsWay !== true;
  return (
    <View
      style={[isStacked ? null : styles.entry, !isHere && styles.onItsWay]}
      accessibilityElementsHidden={!isHere}
      importantForAccessibility={isHere ? "auto" : "no-hide-descendants"}
    >
      <Type
        role="byline"
        tone="muted"
        accessibilityRole="link"
        accessibilityLabel={weather.markLabel}
        onPress={isHere ? weather.onOpenSources : undefined}
        style={isStacked ? null : styles.mark}
      >
        {weather.mark}
      </Type>
      <Type role="summary" style={isStacked ? null : styles.title}>
        {weather.line}
      </Type>
    </View>
  );
}

/** The weather and the reader's own appointments above the news or beside it (docs/specs/021-your-whole-morning.md). */
export function DayAhead({
  heading,
  weather,
  entries,
  empty,
  more,
  isBesideNews = false,
}: DayAheadProps): React.JSX.Element {
  const isStacked = useWindowDimensions().fontScale >= singleColumnFontScale;
  return (
    <View>
      <Pressable
        accessible={false}
        disabled={more === undefined}
        onPress={more?.onPress}
        style={({ pressed }) => [isBesideNews ? styles.beside : styles.block, pressed && styles.pressed]}
      >
        <Type
          role={isBesideNews ? "sectionTitle" : "sectionLabel"}
          tone={isBesideNews ? "ink" : "accent"}
          accessibilityRole="header"
        >
          {heading}
        </Type>
        {weather === undefined ? null : <WeatherLine weather={weather} isStacked={isStacked} />}
        {weather?.notice === undefined ? null : <Type role="summary">{weather.notice}</Type>}
        {entries.length === 0 && empty !== undefined ? <Type role="summary">{empty}</Type> : null}
        {entries.map(({ time, title }, index) => (
          <View key={index} accessible accessibilityLabel={`${time}, ${title}`} style={isStacked ? null : styles.entry}>
            <Type role="byline" tone="muted" style={isStacked ? null : styles.time}>
              {time}
            </Type>
            <Type
              role="summary"
              numberOfLines={isStacked ? undefined : isBesideNews ? 2 : 1}
              style={isStacked ? null : styles.title}
            >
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
      {isBesideNews ? null : <Rule />}
    </View>
  );
}

const styles = StyleSheet.create({
  beside: { gap: space.xs },
  block: { paddingVertical: space.m, gap: space.xs },
  pressed: { opacity: pressedOpacity },
  entry: { flexDirection: "row", alignItems: "baseline", gap: space.m },
  time: { width: ledgerLabelWidth },
  /** Wider than the column at large text, rather than broken over two lines. */
  mark: { minWidth: ledgerLabelWidth },
  title: { flex: 1 },
  onItsWay: { opacity: 0 },
});
