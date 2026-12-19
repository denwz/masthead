import { PaperScreen } from "@masthead/ui";
import { useLocalSearchParams } from "expo-router";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PaperRules } from "../features/why/WhySpike";

/** Spike only: the Paper's rules, shared by every direction. */
export default function RulesRoute(): React.JSX.Element {
  const { paper } = useLocalSearchParams<{ paper: string }>();
  const insets = useSafeAreaInsets();
  return (
    <PaperScreen>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <PaperRules paperId={paper} />
      </ScrollView>
    </PaperScreen>
  );
}
