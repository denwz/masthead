import { useEditionFonts, usePalette } from "@slowpaper/ui";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { FontLoadError } from "../features/app-shell/FontLoadError";
import { PaperTheme } from "../features/app-shell/PaperTheme";
import { Stack } from "../features/app-shell/Router";
import { useFocusOutline } from "../features/app-shell/useFocusOutline";
import { useKeyboard } from "../features/app-shell/useKeyboard";
import { useReduceMotion } from "../features/app-shell/useReduceMotion";
import { useSplashScreen } from "../features/app-shell/useSplashScreen";
import { useWhenActive } from "../features/app-shell/useWhenActive";
import { diagnosticsEnabled } from "../features/diagnostics/Diagnostics";
import { registerEditionDownload } from "../features/edition/BackgroundDownload";
import { removeRetiredSavedEdition } from "../features/edition/SavedEdition";
import { useMorningNotification } from "../features/notification/useMorningNotification";
import { takeInShared } from "../features/parked/SharedPages";
import { weatherDesk } from "../features/your-day/WeatherDesk";
import { startCollecting } from "../modules/slowpaper-metrics";

SplashScreen.preventAutoHideAsync();

export default function RootLayout(): React.JSX.Element | null {
  const palette = usePalette();
  const fonts = useEditionFonts();
  const reduceMotion = useReduceMotion();
  const isSettled = fonts.ready || fonts.error !== null;
  useSplashScreen(isSettled, palette.paper);
  useFocusOutline();
  useKeyboard();
  useMorningNotification(isSettled && fonts.error === null);
  // Here, so that shared pages are in before a paper opens and prints what waits.
  useWhenActive(() => void takeInShared());
  // Here, so that the forecast is on its way while the paper still opens.
  useWhenActive(() => void weatherDesk.ask());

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

  // Keep the splash screen up until the fonts settle, so text never flashes in the system font.
  if (!isSettled) {
    return null;
  }

  if (fonts.error) {
    return <FontLoadError error={fonts.error} />;
  }

  return (
    <PaperTheme paper={palette.paper}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.paper } }}>
        <Stack.Screen name="story/[key]" options={{ animation: reduceMotion ? "fade" : "default" }} />
        <Stack.Screen name="parked-page" options={{ animation: reduceMotion ? "fade" : "default" }} />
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
        <Stack.Screen
          name="delivery-time"
          options={{
            presentation: "formSheet",
            sheetAllowedDetents: [0.75, 1],
            sheetGrabberVisible: true,
            contentStyle: { backgroundColor: palette.paper },
          }}
        />
        <Stack.Screen name="edit" options={{ presentation: "modal" }} />
        <Stack.Screen name="parked" options={{ presentation: "modal" }} />
        <Stack.Screen name="your-day" options={{ presentation: "modal" }} />
        <Stack.Screen name="about" options={{ presentation: "modal" }} />
        <Stack.Screen name="licences" options={{ presentation: "modal" }} />
      </Stack>
    </PaperTheme>
  );
}
