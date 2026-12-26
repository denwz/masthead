import { describe, expect, it } from "@jest/globals";

import { storyMeasures, wideMeasures } from "./StoryMeasures";
import { type TypeRoleName, typeRoles } from "./TypeRoles";

describe("storyMeasures", () => {
  it.each([
    [storyMeasures.lead, "headlineLead", "standfirst"],
    [storyMeasures.sectionLead, "headlineSection", "summary"],
    [storyMeasures.brief, "headlineBrief", "credit"],
    [storyMeasures.across.headline, "headline", "summary"],
    [storyMeasures.column.headline, "headlineColumn", "summaryColumn"],
  ] as [typeof storyMeasures.lead, TypeRoleName, TypeRoleName][])(
    "measures a headline as its type role sets it, above its text",
    (measure, role, text) => {
      const { size, lineHeight, maxScale } = typeRoles[role];
      const above = { size: typeRoles[text].size, maxScale: typeRoles[text].maxScale };
      expect(measure).toEqual({ size, lineHeight, maxScale, above });
    },
  );

  it("gives a line without a line height of its own a little room", () => {
    expect(storyMeasures.column.credit.lineHeight).toBeCloseTo(14.4);
  });

  it("measures a wide page's main stories in the same type as a phone's", () => {
    const { front, section } = wideMeasures.main;
    expect(front.headline).toEqual(storyMeasures.lead);
    expect(front.summary.size).toBe(typeRoles.standfirst.size);
    expect(section.headline).toEqual(storyMeasures.sectionLead);
    expect(section.summary).toEqual(storyMeasures.across.summary);
  });
});
