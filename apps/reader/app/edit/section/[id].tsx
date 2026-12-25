import { useLocalSearchParams } from "../../../features/app-shell/Router";
import { SectionEditorScreen } from "../../../features/edit/SectionEditorScreen";

export default function SectionEditRoute(): React.JSX.Element | null {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SectionEditorScreen sectionId={id} />;
}
