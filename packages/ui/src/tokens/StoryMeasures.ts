import { space } from "./Layout";
import { type TypeRoleName, typeRoles } from "./TypeRoles";

type TextMeasure = { size: number; lineHeight: number };
type HeadlineMeasure = TextMeasure & { maxScale: number };

/** A line of type without a line height of its own stands about this much taller than its size. */
const ownLineHeight = 1.2;

function text(name: TypeRoleName): TextMeasure {
  const { size, lineHeight = size * ownLineHeight } = typeRoles[name];
  return { size, lineHeight };
}

function headline(name: TypeRoleName): HeadlineMeasure {
  return { ...text(name), maxScale: typeRoles[name].maxScale ?? Infinity };
}

/** The sizes a page of the paper is worked out with, from the type roles its stories are set in. */
export const storyMeasures = {
  lead: headline("headlineLead"),
  sectionLead: headline("headlineSection"),
  brief: headline("headlineBrief"),
  across: {
    headline: headline("headline"),
    summary: text("summary"),
    credit: text("credit"),
    gap: space.s,
    padding: space.l,
  },
  column: {
    headline: headline("headlineColumn"),
    summary: text("summaryColumn"),
    credit: text("credit"),
    gap: space.s,
    padding: space.m,
  },
};
