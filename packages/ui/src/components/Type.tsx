import type { ReactNode } from "react";
import { type StyleProp, Text, type TextProps, type TextStyle } from "react-native";

import { type PaletteTone, usePalette } from "../tokens/Palette";
import { resolveTypeRole, type TypeRoleName } from "../tokens/TypeRoles";

export type TypeProps = Pick<
  TextProps,
  "accessible" | "accessibilityLabel" | "accessibilityRole" | "numberOfLines" | "selectable" | "testID"
> & {
  role: TypeRoleName;
  tone?: PaletteTone;
  /** Layout only (alignment, margins). Fonts, sizes and colours come from the role and tone. */
  style?: StyleProp<TextStyle>;
  children: ReactNode;
};

export function Type({ role, tone = "ink", style, children, ...textProps }: TypeProps): React.JSX.Element {
  const palette = usePalette();
  const resolved = resolveTypeRole(role);
  return (
    <Text
      {...textProps}
      maxFontSizeMultiplier={resolved.maxFontSizeMultiplier}
      style={[resolved.style, { color: palette[tone] }, style]}
    >
      {children}
    </Text>
  );
}
