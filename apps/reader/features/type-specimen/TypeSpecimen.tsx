import { articleMeasure, Rule, space, Type, usePalette } from "@slowpaper/ui";
import { ScrollView, View } from "react-native";

import { specimenSamples } from "./Samples";

/**
 * Every type role in packages/ui, set in sample copy. A developer screen for checking fonts and tokens
 * on a device, until M1's edition replaces it as the home route.
 */
export function TypeSpecimen(): React.JSX.Element {
  const palette = usePalette();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.paper }}
      contentContainerStyle={{ alignItems: "center", paddingVertical: space.xl }}
    >
      <View style={{ width: "100%", maxWidth: articleMeasure, paddingHorizontal: space.l }}>
        {specimenSamples.map((sample, index) => (
          <View key={sample.role}>
            {index > 0 ? <Rule /> : null}
            <View
              accessible
              accessibilityLabel={`${sample.name}. ${sample.text}`}
              style={{ paddingVertical: space.l, gap: space.s }}
            >
              <Type role="byline" tone="muted">
                {sample.name}
              </Type>
              <Type role={sample.role} tone={sample.tone}>
                {sample.text}
              </Type>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
