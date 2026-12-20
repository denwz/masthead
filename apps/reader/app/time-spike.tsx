import { useLocalSearchParams } from "expo-router";

import { DeliveryTimeSpike } from "../features/edition/DeliveryTimeSpike";

/** Spike only: slowpaper://time-spike?d=A&s=1 */
export default function TimeSpikeRoute(): React.JSX.Element {
  const { d = "A", s = "1" } = useLocalSearchParams<{ d?: string; s?: string }>();
  return <DeliveryTimeSpike direction={d} screen={s} />;
}
