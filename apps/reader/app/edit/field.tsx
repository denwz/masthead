import { useLocalSearchParams } from "../../features/app-shell/Router";
import { FieldScreen, isFieldKind } from "../../features/edit/FieldScreen";

export default function FieldRoute(): React.JSX.Element | null {
  const { kind, sectionId = "" } = useLocalSearchParams<{ kind?: string; sectionId?: string }>();
  return isFieldKind(kind) ? <FieldScreen kind={kind} sectionId={sectionId} /> : null;
}
