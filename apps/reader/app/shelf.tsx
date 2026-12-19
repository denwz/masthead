import { useLocalSearchParams } from "expo-router";

import { ShelfScreen } from "../features/shelf/ShelfScreen";

export default function ShelfRoute(): React.JSX.Element {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <ShelfScreen fromEdition={from === "edition"} />;
}
