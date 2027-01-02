import { useLocalSearchParams } from "../../../features/app-shell/Router";
import { AddSourceScreen } from "../../../features/edit/AddSourceScreen";

export default function AddSourceRoute(): React.JSX.Element | null {
  const { id, country } = useLocalSearchParams<{ id: string; country?: string }>();
  return <AddSourceScreen sectionId={id} country={country} />;
}
