import { LibreFranklin_500Medium } from "@expo-google-fonts/libre-franklin/500Medium";
import { LibreFranklin_600SemiBold } from "@expo-google-fonts/libre-franklin/600SemiBold";
import { Newsreader_400Regular_Italic } from "@expo-google-fonts/newsreader/400Regular_Italic";
import { Newsreader_500Medium } from "@expo-google-fonts/newsreader/500Medium";
import { Newsreader_600SemiBold } from "@expo-google-fonts/newsreader/600SemiBold";
import { Newsreader_700Bold } from "@expo-google-fonts/newsreader/700Bold";
import { SourceSerif4_400Regular } from "@expo-google-fonts/source-serif-4/400Regular";
import { SourceSerif4_400Regular_Italic } from "@expo-google-fonts/source-serif-4/400Regular_Italic";
import { UnifrakturMaguntia_400Regular } from "@expo-google-fonts/unifrakturmaguntia/400Regular";
import { useFonts } from "expo-font";

/** Every face the edition uses, keyed by the family name type roles refer to. */
export const editionFontFaces = {
  LibreFranklin_500Medium,
  LibreFranklin_600SemiBold,
  Newsreader_400Regular_Italic,
  Newsreader_500Medium,
  Newsreader_600SemiBold,
  Newsreader_700Bold,
  SourceSerif4_400Regular,
  SourceSerif4_400Regular_Italic,
  UnifrakturMaguntia_400Regular,
} as const;

export type EditionFontName = keyof typeof editionFontFaces;

export type EditionFontsState = {
  ready: boolean;
  error: Error | null;
};

export function useEditionFonts(): EditionFontsState {
  const [loaded, error] = useFonts(editionFontFaces);
  return { ready: loaded, error };
}
