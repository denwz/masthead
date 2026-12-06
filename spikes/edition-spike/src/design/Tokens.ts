import { useColorScheme } from "react-native";

export type Palette = {
  paper: string;
  ink: string;
  muted: string;
  rule: string;
  accent: string;
  imageWash: string;
};

const dayEdition: Palette = {
  paper: "#ECEAE3",
  ink: "#1C1B19",
  muted: "#5E5B53",
  rule: "#BDB9AE",
  accent: "#23395B",
  imageWash: "#D9D6CC",
};

const nightEdition: Palette = {
  paper: "#1B1B19",
  ink: "#E4E0D5",
  muted: "#9C978B",
  rule: "#3B3A36",
  accent: "#93AACB",
  imageWash: "#2A2A27",
};

export function usePalette(): Palette {
  return useColorScheme() === "dark" ? nightEdition : dayEdition;
}

/**
 * Font family names are the keys registered with useFonts in the root layout.
 * Roles, not faces: components ask for "headline", never for "Newsreader".
 */
export const fonts = {
  masthead: "UnifrakturMaguntia_400Regular",
  headline: "Newsreader_600SemiBold",
  headlineBold: "Newsreader_700Bold",
  standfirst: "Newsreader_400Regular_Italic",
  body: "SourceSerif4_400Regular",
  bodyItalic: "SourceSerif4_400Regular_Italic",
  utility: "LibreFranklin_500Medium",
  utilityStrong: "LibreFranklin_600SemiBold",
} as const;

/** Type scale in points, a modular scale of roughly 1.25 from a 17 pt body. */
export const typeScale = {
  caption: 12,
  small: 15,
  utility: 13,
  brief: 17,
  body: 17,
  standfirst: 18,
  secondary: 21,
  sectionTitle: 26,
  lead: 32,
  leadTablet: 44,
  masthead: 46,
  mastheadTablet: 76,
} as const;

export const space = {
  hairline: 0.75,
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
  xxl: 36,
} as const;

/** Readable measure for article text, in points (~66 characters at 17 pt). */
export const articleMeasure = 620;

export const tabletBreakpoint = 700;

/**
 * Body text follows Dynamic Type all the way; display type grows less so a
 * headline stays a headline instead of filling the screen word by word.
 */
export const maxTextScale = {
  display: 1.5,
  headline: 2,
} as const;

/** Text scale from which multi-column rows collapse to a single column. */
export const singleColumnFontScale = 1.5;
