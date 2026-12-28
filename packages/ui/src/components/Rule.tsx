import { StyleSheet, View } from "react-native";

import { type PaletteTone, usePalette } from "../tokens/Palette";

/** Hairline between stories, thin under a masthead and above a Section, heavy above the index and the end. */
export type RuleWeight = "hairline" | "thin" | "heavy";

const thickness: Record<RuleWeight, number> = {
  hairline: StyleSheet.hairlineWidth,
  thin: StyleSheet.hairlineWidth * 2,
  heavy: 3,
};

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
      style={{ height: thickness[weight], backgroundColor: palette[tone] }}
    />
  );
}
