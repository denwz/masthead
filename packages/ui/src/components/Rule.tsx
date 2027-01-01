import { StyleSheet, View } from "react-native";

import { type PaletteTone, usePalette } from "../tokens/Palette";

/** Hairline between stories, thin under a nameplate, double under the date and above a Section and the end. */
export type RuleWeight = "hairline" | "thin" | "double";

/** At most a point, or a browser would print the double line as one. */
const line = Math.min(StyleSheet.hairlineWidth * 2, 1);
const thickness: Record<RuleWeight, number> = { hairline: StyleSheet.hairlineWidth, thin: line, double: 4 };

export type RuleProps = {
  weight?: RuleWeight;
  tone?: PaletteTone;
};

export function Rule({ weight = "hairline", tone = "rule" }: RuleProps): React.JSX.Element {
  const palette = usePalette();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { height: thickness[weight] },
        weight === "double"
          ? { borderTopWidth: line, borderBottomWidth: line, borderColor: palette[tone] }
          : { backgroundColor: palette[tone] },
      ]}
    />
  );
}
