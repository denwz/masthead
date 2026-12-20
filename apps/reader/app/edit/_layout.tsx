import { usePalette } from "@masthead/ui";
import { Stack } from "expo-router";

/** The editor, a modal stack with its own paper (docs/specs/009-edit-your-paper.md, decision 10). */
export default function EditLayout(): React.JSX.Element {
  const palette = usePalette();
  const sheet = {
    presentation: "formSheet" as const,
    sheetAllowedDetents: [0.75, 1],
    sheetGrabberVisible: true,
    contentStyle: { backgroundColor: palette.paper },
  };
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.paper } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="section/[id]" />
      <Stack.Screen name="add-source/[id]" options={sheet} />
      <Stack.Screen name="field" options={sheet} />
    </Stack>
  );
}
