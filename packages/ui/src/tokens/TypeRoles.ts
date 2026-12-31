import type { TextStyle } from "react-native";

import type { EditionFontName } from "../fonts/EditionFonts";

export type TypeRole = {
  font: EditionFontName;
  size: number;
  lineHeight?: number;
  letterSpacing?: number;
  /**
   * The most a role grows with Dynamic Type, as a multiple of its size. Article text has no limit;
   * display type stops growing so a headline stays a headline instead of filling the screen word by word,
   * and story text and labels stop at 2× so they never outgrow the headline above them (spec 004, decisions 5 and 8).
   */
  maxScale?: number;
  fontVariant?: TextStyle["fontVariant"];
};

/** Sizes in points. Values come from the M0 spike and its SwiftUI reference (docs/spikes/000-results.md). */
const roles = {
  masthead: { font: "UnifrakturMaguntia_400Regular", size: 46, maxScale: 1.2 },
  mastheadSmall: { font: "UnifrakturMaguntia_400Regular", size: 28, maxScale: 1.2 },
  dateline: { font: "LibreFranklin_500Medium", size: 13, maxScale: 2, fontVariant: ["oldstyle-nums"] },
  mastheadPlain: { font: "Newsreader_700Bold", size: 42, letterSpacing: -0.6, maxScale: 1.2 },
  mastheadPlainSmall: { font: "Newsreader_700Bold", size: 25, letterSpacing: -0.3, maxScale: 1.2 },
  sectionName: { font: "Newsreader_700Bold", size: 32, lineHeight: 36, letterSpacing: -0.6, maxScale: 1.3 },
  sectionTitle: { font: "Newsreader_700Bold", size: 26, maxScale: 1.5 },
  sectionLabel: { font: "LibreFranklin_600SemiBold", size: 13, maxScale: 2 },
  headlineLead: { font: "Newsreader_700Bold", size: 32, lineHeight: 36, letterSpacing: -0.5, maxScale: 1.5 },
  headlineSection: { font: "Newsreader_500Medium", size: 27, lineHeight: 31, letterSpacing: -0.5, maxScale: 1.5 },
  headline: { font: "Newsreader_500Medium", size: 21, lineHeight: 25, letterSpacing: -0.2, maxScale: 2 },
  headlineColumn: { font: "Newsreader_500Medium", size: 18, lineHeight: 22, maxScale: 2 },
  headlineBrief: { font: "Newsreader_500Medium", size: 17, lineHeight: 21, maxScale: 2 },
  standfirst: { font: "Newsreader_400Regular_Italic", size: 19, lineHeight: 27, maxScale: 2 },
  openingLine: { font: "Newsreader_400Regular_Italic", size: 15, lineHeight: 20, maxScale: 2 },
  summary: { font: "SourceSerif4_400Regular", size: 15, lineHeight: 21, maxScale: 2 },
  summaryColumn: { font: "SourceSerif4_400Regular", size: 14, lineHeight: 19, maxScale: 2 },
  body: { font: "SourceSerif4_400Regular", size: 17, lineHeight: 28 },
  bodyEmphasis: { font: "SourceSerif4_400Regular_Italic", size: 17, lineHeight: 28 },
  bodyStrong: { font: "Newsreader_600SemiBold", size: 17, lineHeight: 28 },
  storyCredit: { font: "LibreFranklin_500Medium", size: 13, lineHeight: 20, maxScale: 2 },
  byline: { font: "LibreFranklin_500Medium", size: 13, maxScale: 2 },
  caption: { font: "SourceSerif4_400Regular_Italic", size: 12, lineHeight: 16 },
  squareLetter: { font: "Newsreader_500Medium", size: 26, lineHeight: 32, maxScale: 1.3 },
  squareNumber: { font: "LibreFranklin_500Medium", size: 11, lineHeight: 13, maxScale: 1.3 },
  credit: { font: "LibreFranklin_500Medium", size: 12, maxScale: 2, fontVariant: ["oldstyle-nums"] },
} satisfies Record<string, TypeRole>;

export type TypeRoleName = keyof typeof roles;

export const typeRoles: Record<TypeRoleName, TypeRole> = roles;

export const typeRoleNames = Object.keys(typeRoles) as TypeRoleName[];

export type ResolvedTypeRole = {
  style: TextStyle;
  maxFontSizeMultiplier: number | undefined;
};

export function resolveTypeRole(name: TypeRoleName): ResolvedTypeRole {
  const role = typeRoles[name];
  const style: TextStyle = {
    fontFamily: role.font,
    fontSize: role.size,
    ...(role.lineHeight !== undefined && { lineHeight: role.lineHeight }),
    ...(role.letterSpacing !== undefined && { letterSpacing: role.letterSpacing }),
    ...(role.fontVariant !== undefined && { fontVariant: role.fontVariant }),
  };
  return { style, maxFontSizeMultiplier: role.maxScale };
}
