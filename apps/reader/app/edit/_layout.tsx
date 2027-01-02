import { usePalette } from "@slowpaper/ui";
import { useEffect } from "react";

import { Stack } from "../../features/app-shell/Router";
import { finishEditing } from "../../features/edit/EditSession";

/** Opened at a Section from "Why is this here?", the editor still has its Paper page to go back to. */
export const unstable_settings = { initialRouteName: "index" };

/** The editor, a modal stack with its own paper (docs/specs/009-edit-your-paper.md, decision 10). */
export default function EditLayout(): React.JSX.Element {
  const palette = usePalette();
  useEffect(
    () => () => {
      finishEditing().catch((cause: unknown) => console.error("Your paper could not be opened", cause));
    },
    [],
  );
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
      <Stack.Screen name="country/index" />
      <Stack.Screen name="country/[code]" />
      <Stack.Screen name="add-source/[id]" options={sheet} />
      <Stack.Screen name="field" options={sheet} />
      <Stack.Screen name="language" options={sheet} />
    </Stack>
  );
}
