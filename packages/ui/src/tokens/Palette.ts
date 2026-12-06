import { type ColorSchemeName, useColorScheme } from "react-native";

export type Palette = {
  paper: string;
  ink: string;
  muted: string;
  rule: string;
  accent: string;
  imageWash: string;
};

export type PaletteTone = keyof Palette;

export const dayEdition: Palette = {
  paper: "#ECEAE3",
  ink: "#1C1B19",
  muted: "#5E5B53",
  rule: "#BDB9AE",
  accent: "#23395B",
  imageWash: "#D9D6CC",
};

/** The night edition: the same tones for reading in the dark. */
export const nightEdition: Palette = {
  paper: "#1B1B19",
  ink: "#E4E0D5",
  muted: "#9C978B",
  rule: "#3B3A36",
  accent: "#93AACB",
  imageWash: "#2A2A27",
};

export function paletteFor(scheme: ColorSchemeName | null | undefined): Palette {
  return scheme === "dark" ? nightEdition : dayEdition;
}

export function usePalette(): Palette {
  return paletteFor(useColorScheme());
}
