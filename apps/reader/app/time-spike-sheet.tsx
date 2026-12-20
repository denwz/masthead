import { useLocalSearchParams } from "expo-router";

import { DeliveryTimeSheetSpike } from "../features/edition/DeliveryTimeSpike";

/** Spike only: slowpaper://time-spike-sheet?d=A */
export default function TimeSpikeSheetRoute(): React.JSX.Element {
  const { d = "A" } = useLocalSearchParams<{ d?: string }>();
  return <DeliveryTimeSheetSpike direction={d} />;
}
