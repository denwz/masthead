import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, Text, type TextProps, type TextStyle } from "react-native";

import { type PaletteTone, usePalette } from "../tokens/Palette";
import { resolveTypeRole, type TypeRoleName, typeRoles } from "../tokens/TypeRoles";
import { useStoryReading } from "./StoryReading";

export type TypeProps = Pick<
  TextProps,
  | "accessible"
  | "accessibilityLabel"
  | "accessibilityRole"
  | "adjustsFontSizeToFit"
  | "ellipsizeMode"
  | "minimumFontScale"
  | "numberOfLines"
  | "onLayout"
  | "onPress"
  | "selectable"
  | "testID"
> & {
  role: TypeRoleName;
  tone?: PaletteTone;
  /** Sets the role smaller, as a fraction of its size, such as a long Paper name shrinking to fit the masthead. */
  sizeScale?: number;
  /** Layout only (alignment, margins). Fonts, sizes and colours come from the role and tone. */
  style?: StyleProp<TextStyle>;
  children: ReactNode;
};

function scaledSize(role: TypeRoleName, sizeScale: number): TextStyle {
  const { size, lineHeight } = typeRoles[role];
  return {
    fontSize: size * sizeScale,
    ...(lineHeight !== undefined && { lineHeight: lineHeight * sizeScale }),
  };
}

export function Type({ role, tone = "ink", sizeScale, style, children, ...textProps }: TypeProps): React.JSX.Element {
  const palette = usePalette();
  const resolved = resolveTypeRole(role);
  const reading = useStoryReading();
  return (
    <Text
      accessibilityLanguage={reading.language}
      {...textProps}
      maxFontSizeMultiplier={resolved.maxFontSizeMultiplier}
      style={[
        resolved.style,
        sizeScale !== undefined && scaledSize(role, sizeScale),
        { color: palette[tone] },
        reading.fromRight && styles.fromRight,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  fromRight: { writingDirection: "rtl", textAlign: "right" },
});
