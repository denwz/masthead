import { describe, expect, it } from "@jest/globals";

import { storyMeasures } from "./StoryMeasures";
import { type TypeRoleName, typeRoles } from "./TypeRoles";

describe("storyMeasures", () => {
  it.each([
    [storyMeasures.lead, "headlineLead"],
    [storyMeasures.sectionLead, "headlineSection"],
    [storyMeasures.brief, "headlineBrief"],
    [storyMeasures.across.headline, "headline"],
    [storyMeasures.column.headline, "headlineColumn"],
  ] as [typeof storyMeasures.lead, TypeRoleName][])("measures a headline as its type role sets it", (measure, role) => {
    const { size, lineHeight, maxScale } = typeRoles[role];
    expect(measure).toEqual({ size, lineHeight, maxScale });
  });

  it("gives a line without a line height of its own a little room", () => {
    expect(storyMeasures.column.credit.lineHeight).toBeCloseTo(14.4);
  });
});
