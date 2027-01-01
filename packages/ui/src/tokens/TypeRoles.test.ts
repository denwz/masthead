import { describe, expect, it } from "@jest/globals";

import { editionFontFaces, type EditionFontName } from "../fonts/EditionFonts";
import { resolveTypeRole, type TypeRoleName, typeRoleNames, typeRoles } from "./TypeRoles";

const displayRoles = [
  "masthead",
  "mastheadSmall",
  "sectionName",
  "sectionTitle",
  "headlineLead",
  "headlineSection",
  "headline",
  "headlineColumn",
  "headlineBrief",
] as const;
const storyRoles = ["standfirst", "summary", "summaryColumn"] as const;
const labelRoles = ["dateline", "sectionLabel", "byline", "credit", "storyCredit"] as const;
const squareRoles = ["squareLetter", "squareOwn", "squareNumber"] as const;
const articleRoles = ["body", "bodyEmphasis", "bodyStrong", "caption"] as const;

describe("type roles", () => {
  it.each(typeRoleNames)("%s uses a font the app loads", (role) => {
    expect(Object.keys(editionFontFaces)).toContain(typeRoles[role].font);
  });

  it.each(typeRoleNames)("%s has a line height no smaller than its size", (role) => {
    const { size, lineHeight } = typeRoles[role];
    expect(lineHeight ?? size).toBeGreaterThanOrEqual(size);
  });

  it.each(displayRoles)("%s grows to at most 1.5 times its size", (role) => {
    expect(typeRoles[role].maxScale).toBeLessThanOrEqual(1.5);
  });

  it.each(storyRoles)("%s grows to at most 2 times its size", (role) => {
    expect(typeRoles[role].maxScale).toBe(2);
  });

  it.each(labelRoles)("%s grows to at most 2 times its size, so a label never reaches headline size", (role) => {
    expect(typeRoles[role].maxScale).toBe(2);
  });

  it.each(squareRoles)("%s grows to at most 1.3 times its size, because a square keeps its own", (role) => {
    expect(typeRoles[role].maxScale).toBe(1.3);
  });

  it.each(articleRoles)("%s follows Dynamic Type without a limit", (role) => {
    expect(typeRoles[role].maxScale).toBeUndefined();
  });
});

describe("headlines", () => {
  const byRank = ["headlineLead", "headlineSection", "headline", "headlineColumn", "headlineBrief"] as const;
  const sizeAt = (role: TypeRoleName, textSize: number): number =>
    typeRoles[role].size * Math.min(textSize, typeRoles[role].maxScale ?? textSize);

  it.each([1, 1.5, 2, 3.1])("keep their order at text size %d, and stay above the text under them", (textSize) => {
    const sizes = byRank.map((role) => sizeAt(role, textSize));
    expect(sizes).toEqual([...sizes].sort((one, other) => other - one));
    expect(sizeAt("headlineLead", textSize)).toBeGreaterThan(sizeAt("standfirst", textSize));
    expect(sizeAt("headline", textSize)).toBeGreaterThan(sizeAt("summary", textSize));
    expect(sizeAt("headlineColumn", textSize)).toBeGreaterThan(sizeAt("summaryColumn", textSize));
  });
});

describe("a line of type", () => {
  // Measured in the font files, as a share of the text size: the box of the face, and its tallest letter ("Ž", "Å").
  const faces: Record<EditionFontName, { ascent: number; descent: number; tallest: number }> = {
    LibreCaslonCondensed_700Bold: { ascent: 1.03, descent: 0.27, tallest: 0.96 },
    STIXTwoText_400Regular: { ascent: 0.762, descent: 0.238, tallest: 0.889 },
    STIXTwoText_400Regular_Italic: { ascent: 0.762, descent: 0.238, tallest: 0.889 },
    STIXTwoText_600SemiBold: { ascent: 0.762, descent: 0.238, tallest: 0.895 },
  };

  it.each(typeRoleNames)("in %s holds every accent, the way iOS places it, up to its largest size", (role) => {
    const { font, size, lineHeight, maxScale = 3.1 } = typeRoles[role];
    const { ascent, descent, tallest } = faces[font];
    const own = (ascent + descent) * size;
    const line = lineHeight ?? own;
    // A line taller than the face gets the rest above and below; one that is shorter loses it above.
    const baseline = line >= own ? ascent * size + (line - own) / 2 : line - descent * size;
    const { paddingTop = 0, marginTop = 0 } = resolveTypeRole(role).style;
    for (const scale of [1, maxScale]) {
      expect(baseline * scale + Number(paddingTop)).toBeGreaterThanOrEqual(tallest * size * scale - 0.01);
    }
    expect(Number(paddingTop) + Number(marginTop)).toBeCloseTo(0);
  });
});

describe("resolveTypeRole", () => {
  it("turns a role into a text style and its scale limit", () => {
    expect(resolveTypeRole("headlineLead")).toEqual({
      style: {
        fontFamily: "LibreCaslonCondensed_700Bold",
        fontSize: 48,
        lineHeight: 52,
        letterSpacing: -1.2,
        paddingTop: 9,
        marginTop: -9,
        paddingBottom: 6,
        marginBottom: -6,
      },
      maxFontSizeMultiplier: 1.2,
    });
  });

  it("leaves out settings a role does not have", () => {
    expect(resolveTypeRole("body")).toEqual({
      style: { fontFamily: "STIXTwoText_400Regular", fontSize: 19, lineHeight: 29 },
      maxFontSizeMultiplier: undefined,
    });
  });
});
