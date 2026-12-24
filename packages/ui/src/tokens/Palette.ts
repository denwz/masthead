import { type ColorSchemeName, useColorScheme } from "react-native";

import { dayEdition, nightEdition, type Palette } from "./Tones";

export { dayEdition, nightEdition, type Palette, type PaletteTone } from "./Tones";

export function paletteFor(scheme: ColorSchemeName | null | undefined): Palette {
  return scheme === "dark" ? nightEdition : dayEdition;
}

export function usePalette(): Palette {
  return paletteFor(useColorScheme());
}
