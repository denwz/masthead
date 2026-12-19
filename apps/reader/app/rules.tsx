import { space, usePalette } from "@masthead/ui";
import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PaperRules, TextLink } from "../features/why/WhySpike";

/** Spike only: the Paper's rules, shared by every direction, as a modal over the sheet; no PaperScreen, whose status-bar strip would cover Close inside a modal. */
export default function RulesRoute(): React.JSX.Element {
  const { paper } = useLocalSearchParams<{ paper: string }>();
  const insets = useSafeAreaInsets();
  const palette = usePalette();
  return (
    <View style={{ flex: 1, backgroundColor: palette.paper }}>
      <View style={{ paddingHorizontal: space.l, paddingTop: space.s }}>
        <TextLink label="Close" onPress={() => router.back()} />
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom }}>
        <PaperRules paperId={paper} />
      </ScrollView>
    </View>
  );
}
