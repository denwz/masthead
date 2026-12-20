import { useEditionFonts, usePalette } from "@slowpaper/ui";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { FontLoadError } from "../features/app-shell/FontLoadError";
import { useReduceMotion } from "../features/app-shell/useReduceMotion";
import { diagnosticsEnabled } from "../features/diagnostics/Diagnostics";
import { registerEditionDownload } from "../features/edition/BackgroundDownload";
import { removeRetiredSavedEdition } from "../features/edition/SavedEdition";
import { startCollecting } from "../modules/slowpaper-metrics";

SplashScreen.preventAutoHideAsync();

export default function RootLayout(): React.JSX.Element | null {
  const palette = usePalette();
  const fonts = useEditionFonts();
  const reduceMotion = useReduceMotion();
  const isSettled = fonts.ready || fonts.error !== null;

  useEffect(() => {
    registerEditionDownload();
    removeRetiredSavedEdition();
    if (diagnosticsEnabled) {
      startCollecting();
    }
  }, []);

  useEffect(() => {
    if (fonts.error) {
      console.error("Edition fonts failed to load", fonts.error);
    }
  }, [fonts.error]);

  useEffect(() => {
    async function hideSplash(): Promise<void> {
      try {
        await SplashScreen.hideAsync();
      } catch (error) {
        console.error("Could not hide the splash screen", error);
      }
    }
    if (isSettled) {
      hideSplash();
    }
  }, [isSettled]);

  // Keep the splash screen up until the fonts settle, so text never flashes in the system font.
  if (!isSettled) {
    return null;
  }

  if (fonts.error) {
    return <FontLoadError error={fonts.error} />;
  }

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.paper } }}>
        <Stack.Screen name="story/[key]" options={{ animation: reduceMotion ? "fade" : "default" }} />
        <Stack.Screen
          name="why/[key]"
          options={{
            presentation: "formSheet",
            sheetAllowedDetents: [0.75, 1],
            sheetGrabberVisible: true,
            contentStyle: { backgroundColor: palette.paper },
          }}
        />
        <Stack.Screen name="rules" options={{ presentation: "modal" }} />
        <Stack.Screen name="edit" options={{ presentation: "modal" }} />
        <Stack.Screen
          name="time-spike-sheet"
          options={{
            presentation: "formSheet",
            sheetAllowedDetents: [0.75, 1],
            sheetGrabberVisible: true,
            contentStyle: { backgroundColor: palette.paper },
          }}
        />
      </Stack>
    </>
  );
}
