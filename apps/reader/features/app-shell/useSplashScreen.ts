import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";

/**
 * Paints the native root view in the paper colour, then hides the splash screen once the app is ready.
 *
 * The root view shows for a few frames between the splash screen and the first page. expo-system-ui paints it white
 * or black when the app starts, and app.json takes only one colour for it, so the palette sets it here instead, and
 * again whenever the phone changes between light and dark.
 */
export function useSplashScreen(isReady: boolean, paper: string): void {
  useEffect(() => {
    async function paintThenHide(): Promise<void> {
      try {
        await SystemUI.setBackgroundColorAsync(paper);
      } catch (error) {
        console.error("Could not paint the root view", error);
      }
      try {
        await SplashScreen.hideAsync();
      } catch (error) {
        console.error("Could not hide the splash screen", error);
      }
    }
    if (isReady) {
      paintThenHide();
    }
  }, [isReady, paper]);
}
