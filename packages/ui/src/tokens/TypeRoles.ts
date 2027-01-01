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
};

const headline = "LibreCaslonCondensed_700Bold";
const text = "STIXTwoText_400Regular";
const italic = "STIXTwoText_400Regular_Italic";
const strong = "STIXTwoText_600SemiBold";

/** Sizes in points (docs/specs/026-the-morning-broadsheet.md). */
const roles = {
  masthead: { font: headline, size: 80, letterSpacing: -1.6, maxScale: 1 },
  mastheadSmall: { font: headline, size: 32, letterSpacing: -0.6, maxScale: 1.2 },
  dateline: { font: text, size: 14, lineHeight: 19, maxScale: 2 },
  sectionName: { font: headline, size: 31, lineHeight: 34, letterSpacing: -0.5, maxScale: 1.3 },
  sectionTitle: { font: headline, size: 28, lineHeight: 31, letterSpacing: -0.4, maxScale: 1.5 },
  sectionLabel: { font: strong, size: 14, lineHeight: 19, maxScale: 2 },
  headlineLead: { font: headline, size: 48, lineHeight: 52, letterSpacing: -1.2, maxScale: 1.2 },
  headlineSection: { font: headline, size: 32, lineHeight: 34, letterSpacing: -0.6, maxScale: 1.3 },
  headline: { font: headline, size: 26, lineHeight: 28, letterSpacing: -0.3, maxScale: 1.5 },
  headlineColumn: { font: headline, size: 24, lineHeight: 25, letterSpacing: -0.3, maxScale: 1.5 },
  headlineBrief: { font: headline, size: 20, lineHeight: 22, letterSpacing: -0.2, maxScale: 1.5 },
  standfirst: { font: italic, size: 20, lineHeight: 27, maxScale: 2 },
  openingLine: { font: italic, size: 17, lineHeight: 23, maxScale: 2 },
  summary: { font: text, size: 16, lineHeight: 23, maxScale: 2 },
  summaryColumn: { font: text, size: 15, lineHeight: 20, maxScale: 2 },
  body: { font: text, size: 19, lineHeight: 29 },
  bodyEmphasis: { font: italic, size: 19, lineHeight: 29 },
  bodyStrong: { font: strong, size: 19, lineHeight: 29 },
  storyCredit: { font: text, size: 14, lineHeight: 20, maxScale: 2 },
  byline: { font: text, size: 14, lineHeight: 19, maxScale: 2 },
  caption: { font: italic, size: 14, lineHeight: 19 },
  squareLetter: { font: headline, size: 26, lineHeight: 34, maxScale: 1.3 },
  squareOwn: { font: italic, size: 26, lineHeight: 34, maxScale: 1.3 },
  squareNumber: { font: strong, size: 11, lineHeight: 14, maxScale: 1.3 },
  credit: { font: text, size: 13, lineHeight: 18, maxScale: 2 },
} satisfies Record<string, TypeRole>;

export type TypeRoleName = keyof typeof roles;

export const typeRoles: Record<TypeRoleName, TypeRole> = roles;

export const typeRoleNames = Object.keys(typeRoles) as TypeRoleName[];

/** Shares of the headline face's size: from its lowest tail to its highest accent, and the line it asks for. */
const headlineFace = { tallest: 1.23, line: 1.3 };

/**
 * Headlines are set tighter than their face asks for, and what is drawn outside a text's box can be cut off. iOS takes
 * the missing space from the top of a line, so an accent would go; a browser takes half of it from the bottom, so the
 * tails of a shortened text would. The box is that much larger, and its margins take the room back.
 */
function roomAround({ font, size, lineHeight, maxScale = 1 }: TypeRole): TextStyle {
  if (font !== headline || lineHeight === undefined || lineHeight >= headlineFace.line * size) {
    return {};
  }
  const above = Math.ceil((headlineFace.tallest * size - lineHeight) * maxScale);
  const below = Math.ceil((headlineFace.line * size - lineHeight) / 2);
  return { paddingTop: above, marginTop: -above, paddingBottom: below, marginBottom: -below };
}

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
    ...roomAround(role),
  };
  return { style, maxFontSizeMultiplier: role.maxScale };
}
