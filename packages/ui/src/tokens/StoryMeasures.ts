import { articleMeasure, space } from "./Layout";
import { type TypeRoleName, typeRoles } from "./TypeRoles";

type TextMeasure = { size: number; lineHeight: number; letterSpacing?: number };
type GrowingText = { size: number; maxScale: number };
type HeadlineMeasure = TextMeasure & GrowingText & { above: GrowingText };

/** A line of type without a line height of its own stands about this much taller than its size. */
const ownLineHeight = 1.2;

function text(name: TypeRoleName): TextMeasure {
  const { size, lineHeight = size * ownLineHeight, letterSpacing } = typeRoles[name];
  return { size, lineHeight, ...(letterSpacing !== undefined && { letterSpacing }) };
}

function growing(name: TypeRoleName): GrowingText {
  const { size, maxScale = Infinity } = typeRoles[name];
  return { size, maxScale };
}

function headline(name: TypeRoleName, above: TypeRoleName): HeadlineMeasure {
  return { ...text(name), ...growing(name), above: growing(above) };
}

/** The sizes a page of the paper is worked out with, from the type roles its stories are set in. */
export const storyMeasures = {
  lead: headline("headlineLead", "standfirst"),
  sectionLead: headline("headlineSection", "summary"),
  brief: headline("headlineBrief", "credit"),
  across: {
    headline: headline("headline", "summary"),
    summary: text("summary"),
    credit: text("credit"),
    gap: space.s,
    padding: space.l,
  },
  column: {
    headline: headline("headlineColumn", "summaryColumn"),
    summary: text("summaryColumn"),
    credit: text("credit"),
    gap: space.s,
    padding: space.m,
  },
};

/** What a wide page needs besides those: its longest line, and its main stories with the text under their headlines. */
export const wideMeasures = {
  longestLine: articleMeasure,
  main: {
    front: {
      headline: storyMeasures.lead,
      summary: text("standfirst"),
      credit: text("credit"),
      gap: space.s,
      padding: space.m,
    },
    section: {
      headline: storyMeasures.sectionLead,
      summary: text("summary"),
      credit: text("credit"),
      gap: space.s,
      padding: space.m,
    },
  },
};
