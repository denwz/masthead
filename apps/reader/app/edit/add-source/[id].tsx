import { useLocalSearchParams } from "expo-router";

import { AddSourceScreen } from "../../../features/edit/AddSourceScreen";

export default function AddSourceRoute(): React.JSX.Element | null {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AddSourceScreen sectionId={id} />;
}
