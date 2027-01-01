import { Pressable, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";

import { pressedOpacity, singleColumnFontScale, space, touchTarget } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { resolveTypeRole } from "../../tokens/TypeRoles";
import { ChoiceWord } from "../ChoiceWord";
import { Rule } from "../Rule";
import { Type } from "../Type";

/** A heading over a part of the editor, with the heavy rule under it (docs/specs/009-edit-your-paper.md, decision 6). */
export function EditorHeading({ title }: { title: string }): React.JSX.Element {
  return (
    <View style={styles.heading}>
      <Type role="headline" accessibilityRole="header">
        {title}
      </Type>
      <Rule weight="double" tone="ink" />
    </View>
  );
}

export type EditorAction = { label: string; onPress: () => void; accessibilityLabel?: string };

export type EditorRowProps = {
  title: string;
  /** A Section's name is a headline; a source or a word is set smaller. */
  size?: "section" | "entry";
  /** Beside the title, such as "Up to 6 stories". */
  aside?: string;
  /** Under the title, such as a Section's sources. */
  detail?: string;
  /** The whole row opens something, such as a Section's page. */
  onPress?: () => void;
  /** An action at the row's end, such as "Bring back"; under the text at the largest sizes (decision 9). */
  action?: EditorAction;
  testID?: string;
};

/** One ruled row of the editor: a Section, a source, a word left out. */
export function EditorRow({
  title,
  size = "entry",
  aside,
  detail,
  onPress,
  action,
  testID,
}: EditorRowProps): React.JSX.Element {
  const stacked = useWindowDimensions().fontScale >= singleColumnFontScale;
  const text = (
    <View style={styles.text}>
      <View style={[styles.titleLine, stacked && styles.stackedLine]}>
        <Type role={size === "section" ? "headline" : "headlineBrief"} style={stacked ? undefined : styles.title}>
          {title}
        </Type>
        {aside === undefined ? null : (
          <Type role="byline" tone="muted">
            {aside}
          </Type>
        )}
      </View>
      {detail === undefined ? null : (
        <Type role="summary" tone="muted">
          {detail}
        </Type>
      )}
    </View>
  );
  return (
    <View style={[styles.row, stacked && styles.stackedRow]} testID={testID}>
      {onPress === undefined ? (
        text
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[title, aside, detail].filter((part) => part !== undefined).join(". ")}
          onPress={onPress}
          style={({ pressed }) => [styles.text, pressed && styles.pressed]}
        >
          {text}
        </Pressable>
      )}
      {action === undefined ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.accessibilityLabel ?? action.label}
          onPress={action.onPress}
          hitSlop={space.s}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Type role="sectionLabel" tone="accent">
            {action.label}
          </Type>
        </Pressable>
      )}
    </View>
  );
}

export type WordChoiceProps<T extends string> = {
  /** What the choice is about, for VoiceOver, such as "Trust in Meridian Weekly". */
  accessibilityLabel: string;
  options: { value: T; label: string }[];
  chosen: T;
  onChoose: (value: T) => void;
};

/** A few words side by side, the chosen one in ink and underlined (decision 7); a radio group to VoiceOver. */
export function WordChoice<T extends string>({
  accessibilityLabel,
  options,
  chosen,
  onChoose,
}: WordChoiceProps<T>): React.JSX.Element {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.choices}>
      {options.map((option) => {
        const selected = option.value === chosen;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            onPress={() => onChoose(option.value)}
            style={styles.choice}
          >
            <ChoiceWord word={option.label} chosen={selected} />
          </Pressable>
        );
      })}
    </View>
  );
}

export type StepperProps = {
  /** The value in words, such as "Up to 5 stories". */
  label: string;
  value: number;
  min: number;
  max: number;
  fewerLabel: string;
  moreLabel: string;
  onChange: (value: number) => void;
};

/** − and + either side of a value in words; VoiceOver adjusts it by swiping up or down. */
export function Stepper({ label, value, min, max, fewerLabel, moreLabel, onChange }: StepperProps): React.JSX.Element {
  const palette = usePalette();
  const key = (sign: "−" | "+", name: string, next: number): React.JSX.Element => {
    const disabled = next < min || next > max;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => onChange(next)}
        style={({ pressed }) => [styles.key, { borderColor: palette.rule }, (pressed || disabled) && styles.pressed]}
      >
        <Type role="headline" tone={disabled ? "muted" : "ink"}>
          {sign}
        </Type>
      </Pressable>
    );
  };
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) => {
        const next = value + (nativeEvent.actionName === "increment" ? 1 : -1);
        if (next >= min && next <= max) {
          onChange(next);
        }
      }}
      style={styles.stepper}
    >
      {key("−", fewerLabel, value - 1)}
      <Type role="byline" style={styles.stepperValue}>
        {label}
      </Type>
      {key("+", moreLabel, value + 1)}
    </View>
  );
}

export type EditorFieldProps = {
  label: string;
  /** A web address gets the keyboard for one. */
  holds?: "text" | "webAddress";
  /** Opens the keyboard at once, on a sheet that is only this field. */
  autoFocus?: boolean;
  value: string;
  onChangeText: (value: string) => void;
  onSubmit: () => void;
};

/** One field of text in the reading face, for a name, a word or an address. */
export function EditorField({
  label,
  holds = "text",
  autoFocus = true,
  value,
  onChangeText,
  onSubmit,
}: EditorFieldProps): React.JSX.Element {
  const palette = usePalette();
  const body = resolveTypeRole("body");
  return (
    <TextInput
      accessibilityLabel={label}
      autoFocus={autoFocus}
      keyboardType={holds === "webAddress" ? "url" : "default"}
      textContentType={holds === "webAddress" ? "URL" : "none"}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="done"
      value={value}
      onChangeText={onChangeText}
      onSubmitEditing={onSubmit}
      maxFontSizeMultiplier={body.maxFontSizeMultiplier}
      selectionColor={palette.accent}
      style={[body.style, styles.field, { color: palette.ink, borderColor: palette.ink }]}
      testID="editor-field"
    />
  );
}

const styles = StyleSheet.create({
  heading: { marginTop: space.xl, marginBottom: space.xs, gap: space.xs },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: touchTarget, paddingVertical: space.s },
  stackedRow: { flexDirection: "column", alignItems: "flex-start", gap: space.xs },
  text: { flex: 1, gap: space.xs, alignSelf: "stretch" },
  titleLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: space.s,
  },
  stackedLine: { flexDirection: "column", alignItems: "flex-start", gap: space.xs },
  title: { flexShrink: 1 },
  action: { minHeight: touchTarget, justifyContent: "center" },
  pressed: { opacity: pressedOpacity },
  choices: { flexDirection: "row", flexWrap: "wrap", columnGap: space.l },
  choice: { minHeight: touchTarget, justifyContent: "center" },
  stepper: { flexDirection: "row", alignItems: "center", gap: space.m, flexWrap: "wrap" },
  key: {
    width: touchTarget,
    height: touchTarget,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperValue: { textAlign: "center" },
  field: {
    borderBottomWidth: 2,
    paddingVertical: space.s,
    minHeight: touchTarget,
    // iOS sets a field's letters at the bottom of a taller line and cuts them off there, so one line takes the font's own height.
    lineHeight: undefined,
  },
});
