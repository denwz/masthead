import { LibreFranklin_500Medium } from "@expo-google-fonts/libre-franklin/500Medium";
import { LibreFranklin_600SemiBold } from "@expo-google-fonts/libre-franklin/600SemiBold";
import { Newsreader_400Regular_Italic } from "@expo-google-fonts/newsreader/400Regular_Italic";
import { Newsreader_600SemiBold } from "@expo-google-fonts/newsreader/600SemiBold";
import { Newsreader_700Bold } from "@expo-google-fonts/newsreader/700Bold";
import { SourceSerif4_400Regular } from "@expo-google-fonts/source-serif-4/400Regular";
import { SourceSerif4_400Regular_Italic } from "@expo-google-fonts/source-serif-4/400Regular_Italic";
import { UnifrakturMaguntia_400Regular } from "@expo-google-fonts/unifrakturmaguntia/400Regular";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { usePalette } from "@/design/Tokens";

SplashScreen.preventAutoHideAsync();

export default function RootLayout(): React.JSX.Element | null {
  const palette = usePalette();
  const [fontsLoaded, fontError] = useFonts({
    LibreFranklin_500Medium,
    LibreFranklin_600SemiBold,
    Newsreader_400Regular_Italic,
    Newsreader_600SemiBold,
    Newsreader_700Bold,
    SourceSerif4_400Regular,
    SourceSerif4_400Regular_Italic,
    UnifrakturMaguntia_400Regular,
  });
  const isReady = fontsLoaded || !!fontError;

  useEffect(() => {
    if (fontError) {
      console.error("Edition fonts failed to load; falling back to system fonts.", fontError);
    }
    if (isReady) {
      SplashScreen.hideAsync();
    }
  }, [fontError, isReady]);

  if (!isReady) {
    return null;
  }

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.paper } }} />
    </>
  );
}
