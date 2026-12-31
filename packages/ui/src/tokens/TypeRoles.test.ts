import { describe, expect, it } from "@jest/globals";

import { editionFontFaces } from "../fonts/EditionFonts";
import { resolveTypeRole, typeRoleNames, typeRoles } from "./TypeRoles";

const displayRoles = [
  "masthead",
  "mastheadSmall",
  "mastheadPlain",
  "mastheadPlainSmall",
  "sectionName",
  "sectionTitle",
  "headlineLead",
  "headlineSection",
] as const;
const storyRoles = ["headline", "headlineColumn", "headlineBrief", "standfirst", "summary", "summaryColumn"] as const;
const labelRoles = ["dateline", "sectionLabel", "byline", "credit", "storyCredit"] as const;
const squareRoles = ["squareLetter", "squareNumber"] as const;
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
  it("sets only the Front Page's main story in bold, of all stories", () => {
    const headlines = ["headlineLead", "headlineSection", "headline", "headlineColumn", "headlineBrief"] as const;
    expect(headlines.filter((role) => typeRoles[role].font !== "Newsreader_500Medium")).toEqual(["headlineLead"]);
    expect(typeRoles.headlineLead.font).toBe("Newsreader_700Bold");
  });

  it("sets a Section's name in bold", () => {
    expect(typeRoles.sectionName.font).toBe("Newsreader_700Bold");
  });
});

describe("resolveTypeRole", () => {
  it("turns a role into a text style and its scale limit", () => {
    expect(resolveTypeRole("headlineLead")).toEqual({
      style: { fontFamily: "Newsreader_700Bold", fontSize: 32, lineHeight: 36, letterSpacing: -0.5 },
      maxFontSizeMultiplier: 1.5,
    });
  });

  it("leaves out settings a role does not have", () => {
    expect(resolveTypeRole("body")).toEqual({
      style: { fontFamily: "SourceSerif4_400Regular", fontSize: 17, lineHeight: 28 },
      maxFontSizeMultiplier: undefined,
    });
  });

  it("passes figure styles through", () => {
    expect(resolveTypeRole("dateline").style.fontVariant).toEqual(["oldstyle-nums"]);
  });
});
