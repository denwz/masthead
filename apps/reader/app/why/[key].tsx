import { findEditionItem } from "@masthead/core";
import { PaperScreen } from "@masthead/ui";
import { useLocalSearchParams } from "expo-router";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { shownEdition } from "../../features/edition/CurrentEdition";
import { WhyColumn } from "../../features/why/WhySpike";

/** Spike only: direction C, a page. */
export default function WhyPage(): React.JSX.Element | null {
  const { key } = useLocalSearchParams<{ key: string }>();
  const insets = useSafeAreaInsets();
  const bundle = shownEdition();
  const item = bundle === null ? null : findEditionItem(bundle, key);
  if (bundle === null || item === null) {
    return null;
  }
  return (
    <PaperScreen>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <WhyColumn bundle={bundle} item={item} />
      </ScrollView>
    </PaperScreen>
  );
}
