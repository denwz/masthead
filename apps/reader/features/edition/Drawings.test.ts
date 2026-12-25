import { describe, expect, it } from "@jest/globals";
import { starterPapers } from "@slowpaper/core";

import { sectionDrawing } from "./Drawings";

describe("the drawings", () => {
  it("give every Section of the Starter Papers its own", () => {
    const sectionIds = new Set(starterPapers.flatMap((paper) => paper.sections.map((section) => section.id)));
    const names = [...sectionIds].map(sectionDrawing);
    expect(names).not.toContain("ornament");
    expect(new Set(names).size).toBe(names.length);
  });

  it("give any other Section the plain ornament", () => {
    expect(sectionDrawing("gardening")).toBe("ornament");
  });
});
