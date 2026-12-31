import { LibreCaslonCondensed_700Bold } from "@expo-google-fonts/libre-caslon-condensed/700Bold";
import { STIXTwoText_400Regular } from "@expo-google-fonts/stix-two-text/400Regular";
import { STIXTwoText_400Regular_Italic } from "@expo-google-fonts/stix-two-text/400Regular_Italic";
import { STIXTwoText_600SemiBold } from "@expo-google-fonts/stix-two-text/600SemiBold";
import { useFonts } from "expo-font";

/** Every face the edition uses, keyed by the family name type roles refer to. */
export const editionFontFaces = {
  LibreCaslonCondensed_700Bold,
  STIXTwoText_400Regular,
  STIXTwoText_400Regular_Italic,
  STIXTwoText_600SemiBold,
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
