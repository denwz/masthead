import { useLocalSearchParams } from "../../../features/app-shell/Router";
import { AddSourceScreen } from "../../../features/edit/AddSourceScreen";

export default function AddSourceRoute(): React.JSX.Element | null {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AddSourceScreen sectionId={id} />;
}
