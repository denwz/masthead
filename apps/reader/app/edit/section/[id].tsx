import { useLocalSearchParams } from "expo-router";

import { SectionEditorScreen } from "../../../features/edit/SectionEditorScreen";

export default function SectionEditRoute(): React.JSX.Element | null {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SectionEditorScreen sectionId={id} />;
}
