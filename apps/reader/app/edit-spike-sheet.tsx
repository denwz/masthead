import { useLocalSearchParams } from "expo-router";

import { EditorSpike } from "../features/edit/EditorSpike";

/** Spike only: masthead://edit-spike-sheet?d=A&s=1 */
export default function EditSpikeSheetRoute(): React.JSX.Element {
  const { d = "A", s = "1" } = useLocalSearchParams<{ d?: string; s?: string }>();
  return <EditorSpike direction={d} screen={s} />;
}
