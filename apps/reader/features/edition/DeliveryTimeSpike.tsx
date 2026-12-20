/**
 * Spike only (spec 010 design round): three directions for choosing the delivery time, chosen with
 * slowpaper://time-spike?d=A|B|C&s=1|2 and slowpaper://time-spike-sheet?d=A|B. A: a sheet with the time set
 * large and stepped by the quarter hour. B: a sheet set as a timetable of the day. C: the colophon itself.
 */
import { Rule, space, touchTarget, Type, usePalette } from "@slowpaper/ui";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const quarter = 15;
const day = 24 * 60;
const startsAt = 6 * 60 + 30;

function clock(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function step(minutes: number, by: number): number {
  return (minutes + by + day) % day;
}

const stories = [
  { headline: "A choir of three hundred sings the harbour lights on", credit: "Lantern Arts" },
  { headline: "Quay Street bookshop turns its window over to local poets", credit: "Lantern Arts" },
];

function EndOfEdition({ children }: { children: React.ReactNode }): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  return (
    <ScrollView
      ref={scroll}
      onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      style={{ backgroundColor: palette.paper }}
      contentContainerStyle={{ paddingTop: insets.top + space.s, paddingHorizontal: space.l }}
    >
      {stories.map((story) => (
        <View key={story.headline} style={styles.story}>
          <Type role="headline">{story.headline}</Type>
          <Type role="byline" tone="muted">
            {story.credit}
          </Type>
          <Rule />
        </View>
      ))}
      <View style={styles.colophon}>
        <Rule weight="heavy" tone="ink" />
        <View style={styles.colophonBody}>
          <Type role="mastheadSmall" style={styles.centred}>
            The Morning Brief
          </Type>
          <Type role="headline" style={[styles.centred, styles.spaced]}>
            That’s the paper for Monday, 21 December.
          </Type>
          {children}
          <Type role="credit" tone="muted" style={[styles.centred, styles.spaced]}>
            22 stories from 9 of your sources, in 6 pages.
          </Type>
          <QuietLink label="Read another paper" />
          <QuietLink label="Edit this paper" />
        </View>
      </View>
    </ScrollView>
  );
}

function QuietLink({ label, onPress }: { label: string; onPress?: () => void }): React.JSX.Element {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={styles.quietLink}>
      <Type role="sectionLabel" tone="accent" style={styles.centred}>
        {label}
      </Type>
    </Pressable>
  );
}

/** − and + either side of a time; held down, it keeps stepping. VoiceOver adjusts it by swiping. */
function TimeStepper({
  minutes,
  onChange,
  size,
}: {
  minutes: number;
  onChange: (update: (minutes: number) => number) => void;
  size: "large" | "inline";
}): React.JSX.Element {
  const palette = usePalette();
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = (): void => {
    if (repeat.current !== null) {
      clearInterval(repeat.current);
      repeat.current = null;
    }
  };
  const key = (sign: "−" | "+", by: number): React.JSX.Element => (
    <Pressable
      accessibilityElementsHidden
      importantForAccessibility="no"
      onPress={() => onChange((current) => step(current, by))}
      onLongPress={() => {
        repeat.current = setInterval(() => onChange((current) => step(current, by)), 120);
      }}
      onPressOut={stop}
      style={({ pressed }) => [
        size === "large" ? styles.largeKey : styles.inlineKey,
        { borderColor: palette.rule },
        pressed && styles.pressed,
      ]}
    >
      <Type role={size === "large" ? "sectionTitle" : "headline"}>{sign}</Type>
    </Pressable>
  );
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Delivery time"
      accessibilityValue={{ text: clock(minutes) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) =>
        onChange((current) => step(current, nativeEvent.actionName === "increment" ? quarter : -quarter))
      }
      style={styles.stepper}
    >
      {key("−", -quarter)}
      <Type
        role={size === "large" ? "headlineLead" : "standfirst"}
        style={size === "large" ? styles.largeTime : styles.inlineTime}
      >
        {clock(minutes)}
      </Type>
      {key("+", quarter)}
    </View>
  );
}

function SheetFrame({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: palette.paper }}
      contentContainerStyle={{
        paddingTop: space.xl,
        paddingBottom: insets.bottom + space.xxl,
        paddingHorizontal: space.l,
      }}
    >
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.done}>
        <Type role="sectionLabel" tone="accent">
          Done
        </Type>
      </Pressable>
      <Type role="sectionTitle" accessibilityRole="header">
        {title}
      </Type>
      {children}
    </ScrollView>
  );
}

const suggestions = [5 * 60 + 30, 6 * 60 + 30, 7 * 60 + 30, 8 * 60 + 30, 18 * 60];

function SheetA(): React.JSX.Element {
  const [minutes, setMinutes] = useState(startsAt);
  return (
    <SheetFrame title="Delivery time">
      <Type role="summary" tone="muted" style={styles.note}>
        Your paper arrives at this time every day, wherever your phone is.
      </Type>
      <Rule />
      <View style={styles.largeStepperRow}>
        <TimeStepper minutes={minutes} onChange={setMinutes} size="large" />
      </View>
      <View style={styles.suggestions}>
        {suggestions.map((time) => (
          <Pressable
            key={time}
            accessibilityRole="button"
            accessibilityLabel={`Set ${clock(time)}`}
            onPress={() => setMinutes(time)}
            style={styles.suggestion}
          >
            <Type role="byline" tone={time === minutes ? "ink" : "muted"}>
              {clock(time)}
            </Type>
          </Pressable>
        ))}
      </View>
      <Rule />
      <Type role="summary" tone="muted" style={styles.note}>
        {minutes === startsAt
          ? "Today’s paper stays as it is."
          : `From tomorrow, your paper arrives at ${clock(minutes)}. Today’s stays as it is.`}
      </Type>
    </SheetFrame>
  );
}

const parts = [
  { name: "Night", from: 0, to: 5 },
  { name: "Morning", from: 5, to: 12 },
  { name: "Afternoon", from: 12, to: 18 },
  { name: "Evening", from: 18, to: 24 },
];

function SheetB(): React.JSX.Element {
  const palette = usePalette();
  const [minutes, setMinutes] = useState(startsAt);
  return (
    <SheetFrame title="Delivery time">
      <Type role="summary" tone="muted" style={styles.note}>
        {`Your paper arrives at ${clock(minutes)} every day, wherever your phone is. A new time starts tomorrow.`}
      </Type>
      {parts
        .filter((part) => part.name !== "Night")
        .concat(parts.filter((part) => part.name === "Night"))
        .map((part) => (
          <View key={part.name} style={styles.part}>
            <Type role="sectionLabel" accessibilityRole="header">
              {part.name}
            </Type>
            <Rule />
            {Array.from({ length: part.to - part.from }, (_, index) => part.from + index).map((hour) => (
              <View key={hour} style={[styles.timetableRow, { borderBottomColor: palette.rule }]}>
                {[0, 15, 30, 45].map((minute) => {
                  const time = hour * 60 + minute;
                  const selected = time === minutes;
                  return (
                    <Pressable
                      key={minute}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={clock(time)}
                      onPress={() => setMinutes(time)}
                      style={styles.cell}
                    >
                      <Type role="byline" tone={selected ? "ink" : "muted"}>
                        {clock(time)}
                      </Type>
                      <View style={[styles.underline, { backgroundColor: selected ? palette.ink : "transparent" }]} />
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        ))}
    </SheetFrame>
  );
}

function EndA(): React.JSX.Element {
  return (
    <EndOfEdition>
      <Type role="standfirst" style={styles.centred}>
        Next edition 06:30.
      </Type>
      <QuietLink label="Change the time" onPress={() => router.push("/time-spike-sheet?d=A")} />
    </EndOfEdition>
  );
}

function EndB(): React.JSX.Element {
  return (
    <EndOfEdition>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next edition 06:30"
        accessibilityHint="Changes the time your paper arrives"
        onPress={() => router.push("/time-spike-sheet?d=B")}
        style={styles.timeLink}
      >
        <Type role="standfirst" style={styles.centred}>
          Next edition{" "}
          <Type role="standfirst" tone="accent" style={styles.underlined}>
            06:30
          </Type>
          .
        </Type>
      </Pressable>
    </EndOfEdition>
  );
}

function EndC({ changed }: { changed: boolean }): React.JSX.Element {
  const [minutes, setMinutes] = useState(changed ? 7 * 60 + 15 : startsAt);
  return (
    <EndOfEdition>
      <Type role="standfirst" style={styles.centred}>
        Next edition
      </Type>
      <TimeStepper minutes={minutes} onChange={setMinutes} size="inline" />
      <Type role="credit" tone="muted" style={styles.centred}>
        {minutes === startsAt ? "Every day, wherever your phone is." : "From tomorrow. Today’s paper stays as it is."}
      </Type>
    </EndOfEdition>
  );
}

export function DeliveryTimeSpike({ direction, screen }: { direction: string; screen: string }): React.JSX.Element {
  if (direction === "C") {
    return <EndC key={screen} changed={screen === "2"} />;
  }
  return direction === "B" ? <EndB /> : <EndA />;
}

export function DeliveryTimeSheetSpike({ direction }: { direction: string }): React.JSX.Element {
  return direction === "B" ? <SheetB /> : <SheetA />;
}

const styles = StyleSheet.create({
  story: { gap: space.s, paddingTop: space.l },
  colophon: { marginTop: space.xxl },
  colophonBody: { alignItems: "center", gap: space.s, paddingTop: space.xxl, paddingBottom: space.xxl * 2 },
  spaced: { marginTop: space.l },
  centred: { textAlign: "center" },
  quietLink: { minHeight: touchTarget, justifyContent: "center", paddingHorizontal: space.l },
  timeLink: { minHeight: touchTarget, justifyContent: "center" },
  underlined: { textDecorationLine: "underline" },
  done: { minHeight: touchTarget, justifyContent: "center", alignSelf: "flex-start" },
  note: { marginTop: space.s, marginBottom: space.l },
  stepper: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.l },
  largeStepperRow: { paddingVertical: space.xl },
  largeKey: {
    width: touchTarget + space.l,
    height: touchTarget + space.l,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  inlineKey: {
    width: touchTarget,
    height: touchTarget,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  largeTime: { minWidth: 120, textAlign: "center", fontVariant: ["tabular-nums"] },
  inlineTime: { minWidth: 70, textAlign: "center", fontVariant: ["tabular-nums"] },
  pressed: { opacity: 0.6 },
  suggestions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: space.s,
    paddingBottom: space.l,
  },
  suggestion: { minHeight: touchTarget, minWidth: touchTarget, justifyContent: "center", paddingHorizontal: space.s },
  part: { marginTop: space.xl, gap: space.xs },
  timetableRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: touchTarget,
  },
  cell: { flex: 1, minHeight: touchTarget, justifyContent: "center", alignItems: "center" },
  underline: { height: 1, alignSelf: "stretch", marginHorizontal: space.m, marginTop: 2 },
});
