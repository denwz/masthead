import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, Text, type TextProps, type TextStyle } from "react-native";

import { type PaletteTone, usePalette } from "../tokens/Palette";
import { resolveTypeRole, type TypeRoleName, typeRoles } from "../tokens/TypeRoles";
import { useStoryReading } from "./StoryReading";
import { useUnderPointer } from "./UnderPointer";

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
  /** Multiplies the role's size, such as for a Paper name that has to fit the masthead. */
  sizeScale?: number;
  /** Layout only (alignment, margins). Fonts, sizes and colours come from the role and tone. */
  style?: StyleProp<TextStyle>;
  children: ReactNode;
};

function scaledSize(role: TypeRoleName, sizeScale: number): TextStyle {
  const { size, lineHeight, letterSpacing } = typeRoles[role];
  return {
    fontSize: size * sizeScale,
    ...(lineHeight !== undefined && { lineHeight: lineHeight * sizeScale }),
    ...(letterSpacing !== undefined && { letterSpacing: letterSpacing * sizeScale }),
  };
}

type Side = "Top" | "Bottom";

/** The space a screen asks for on one side of a text, in points, however it says so. */
function askedFor(asked: TextStyle, kind: "margin" | "padding", side: Side): number {
  return Number(asked[`${kind}${side}`] ?? asked[`${kind}Vertical`] ?? asked[kind] ?? 0);
}

/** The room a tight headline needs around it (TypeRoles.ts), added to the space its screen asks for. */
function roomAndSpace(role: TextStyle, asked: TextStyle): TextStyle {
  if (role.paddingTop === undefined) {
    return {};
  }
  return {
    paddingTop: Number(role.paddingTop) + askedFor(asked, "padding", "Top"),
    marginTop: Number(role.marginTop) + askedFor(asked, "margin", "Top"),
    paddingBottom: Number(role.paddingBottom) + askedFor(asked, "padding", "Bottom"),
    marginBottom: Number(role.marginBottom) + askedFor(asked, "margin", "Bottom"),
  };
}

export function Type({ role, tone = "ink", sizeScale, style, children, ...textProps }: TypeProps): React.JSX.Element {
  const palette = usePalette();
  const resolved = resolveTypeRole(role);
  const reading = useStoryReading();
  const underlined = useUnderPointer();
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
        (underlined === "all" || (underlined === "headline" && role.startsWith("headline"))) && styles.underlined,
        style,
        roomAndSpace(resolved.style, StyleSheet.flatten(style) ?? {}),
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  fromRight: { writingDirection: "rtl", textAlign: "right" },
  underlined: { textDecorationLine: "underline" },
});
