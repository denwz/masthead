import { Pressable, StyleSheet } from "react-native";

import { buttonCornerRadius, pressedOpacity, space, touchTarget } from "../tokens/Layout";
import { usePalette } from "../tokens/Palette";
import { Type } from "./Type";

export type PrimaryButtonProps = { label: string; onPress: () => void; disabled?: boolean };

/** The one thing a page asks for, such as "Print my paper". */
export function PrimaryButton({ label, onPress, disabled = false }: PrimaryButtonProps): React.JSX.Element {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.accent },
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <Type role="sectionLabel" tone="paper" style={styles.label}>
        {label}
      </Type>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: touchTarget,
    paddingHorizontal: space.xl,
    paddingVertical: space.m,
    justifyContent: "center",
    borderRadius: buttonCornerRadius,
  },
  label: { textAlign: "center" },
  pressed: { opacity: pressedOpacity },
});
