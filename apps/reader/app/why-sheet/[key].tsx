import { findEditionItem } from "@masthead/core";
import { useLocalSearchParams } from "expo-router";
import { ScrollView } from "react-native";

import { shownEdition } from "../../features/edition/CurrentEdition";
import { WhyLedger } from "../../features/why/WhySpike";

/** Spike only: direction B, a sheet over the story. */
export default function WhySheet(): React.JSX.Element | null {
  const { key } = useLocalSearchParams<{ key: string }>();
  const bundle = shownEdition();
  const item = bundle === null ? null : findEditionItem(bundle, key);
  if (bundle === null || item === null) {
    return null;
  }
  return (
    <ScrollView>
      <WhyLedger bundle={bundle} item={item} />
    </ScrollView>
  );
}
