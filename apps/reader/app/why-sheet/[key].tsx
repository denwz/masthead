import { findEditionItem } from "@masthead/core";
import { useLocalSearchParams } from "expo-router";
import { ScrollView } from "react-native";

import { shownEdition } from "../../features/edition/CurrentEdition";
import { sampleOf, WhyLedger } from "../../features/why/WhySpike";

/** Spike only: direction B, a sheet over the story. */
export default function WhySheet(): React.JSX.Element | null {
  const { key, sample } = useLocalSearchParams<{ key: string; sample?: string }>();
  const bundle = shownEdition();
  const item = bundle === null ? null : findEditionItem(bundle, key);
  if (bundle === null || item === null) {
    return null;
  }
  return (
    <ScrollView>
      {sample === "m2" ? (
        <WhyLedger bundle={bundle} item={sampleOf(item)} sameTiers={false} />
      ) : (
        <WhyLedger bundle={bundle} item={item} />
      )}
    </ScrollView>
  );
}
