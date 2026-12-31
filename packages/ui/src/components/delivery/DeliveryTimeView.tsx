import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { pressedOpacity, space, touchTarget } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { Rule } from "../Rule";
import { Type } from "../Type";

/** How often a held − or + steps the time again. */
const repeatMs = 120;

export type DeliveryTimeShortcut = { time: string; current: boolean };

export type DeliveryTimeViewProps = {
  /** The chosen time, "HH:MM". */
  time: string;
  /** What VoiceOver calls the control, "Delivery time". */
  label: string;
  /** Moves the time a quarter hour later (1) or earlier (-1), wrapping past midnight. */
  onStep: (direction: 1 | -1) => void;
  /** Common times to jump to, in a fixed order (docs/specs/010-your-morning.md, decision 7). */
  shortcuts: DeliveryTimeShortcut[];
  /** What a shortcut says to VoiceOver, such as "Set 07:30". */
  shortcutLabel: (time: string) => string;
  onChoose: (time: string) => void;
  /** When the time takes effect, under the control (decision 8). */
  footLine: string;
};

/**
 * The delivery time control of the Delivery time sheet (spec 010, decisions 6 to 8): the time set large
 * between − and +, which keep stepping while held, the common times, and when a change takes effect.
 * VoiceOver reads the − time + row as one adjustable element.
 */
export function DeliveryTimeView({
  time,
  label,
  onStep,
  shortcuts,
  shortcutLabel,
  onChoose,
  footLine,
}: DeliveryTimeViewProps): React.JSX.Element {
  const palette = usePalette();
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopRepeat = (): void => {
    if (repeat.current !== null) {
      clearInterval(repeat.current);
      repeat.current = null;
    }
  };
  useEffect(() => stopRepeat, []);

  const key = (sign: string, direction: 1 | -1): React.JSX.Element => (
    <Pressable
      accessibilityElementsHidden
      importantForAccessibility="no"
      onPress={() => onStep(direction)}
      onLongPress={() => {
        stopRepeat();
        repeat.current = setInterval(() => onStep(direction), repeatMs);
      }}
      onPressOut={stopRepeat}
      testID={direction === 1 ? "delivery-time-later" : "delivery-time-earlier"}
      style={({ pressed }) => [styles.key, { borderColor: palette.rule }, pressed && styles.pressed]}
    >
      <Type role="sectionTitle">{sign}</Type>
    </Pressable>
  );

  return (
    <View>
      <Rule />
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: time }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => onStep(nativeEvent.actionName === "increment" ? 1 : -1)}
        style={styles.stepper}
      >
        {key("−", -1)}
        <Type role="headlineLead" style={styles.time}>
          {time}
        </Type>
        {key("+", 1)}
      </View>
      <View style={styles.shortcuts}>
        {shortcuts.map((shortcut) => (
          <Pressable
            key={shortcut.time}
            accessibilityRole="button"
            accessibilityLabel={shortcutLabel(shortcut.time)}
            accessibilityState={{ selected: shortcut.current }}
            onPress={() => onChoose(shortcut.time)}
            style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}
          >
            <Type role="byline" tone={shortcut.current ? "ink" : "muted"}>
              {shortcut.time}
            </Type>
          </Pressable>
        ))}
      </View>
      <Rule />
      <Type role="summary" tone="muted" style={styles.foot}>
        {footLine}
      </Type>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.l,
    paddingVertical: space.xl,
  },
  key: {
    width: touchTarget + space.l,
    height: touchTarget + space.l,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: "center",
    justifyContent: "center",
  },
  time: { textAlign: "center", fontVariant: ["tabular-nums"] },
  shortcuts: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.s, paddingBottom: space.l },
  shortcut: { minHeight: touchTarget, minWidth: touchTarget, justifyContent: "center", paddingHorizontal: space.s },
  foot: { marginTop: space.l },
  pressed: { opacity: pressedOpacity },
});
