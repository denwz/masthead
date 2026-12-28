import { useLocalSearchParams } from "../../features/app-shell/Router";
import { LanguageScreen } from "../../features/edit/LanguageScreen";

export default function LanguageRoute(): React.JSX.Element | null {
  const { sourceId } = useLocalSearchParams<{ sourceId?: string }>();
  return sourceId === undefined ? null : <LanguageScreen sourceId={sourceId} />;
}
