import { describe, expect, it } from "@jest/globals";
import { starterPapers } from "@slowpaper/core";

import { sectionDrawing } from "./Drawings";

describe("the drawings", () => {
  it("give every Section of the Starter Papers its own", () => {
    const sectionNames = new Set(starterPapers.flatMap((paper) => paper.sections.map((section) => section.name)));
    const names = [...sectionNames].map(sectionDrawing);
    expect(names).not.toContain("ornament");
    expect(new Set(names).size).toBe(names.length);
  });

  it("give a reader's own Section with such a name the same one", () => {
    expect(sectionDrawing("sport")).toBe("football");
  });

  it("give any other name the plain ornament, also a renamed Section", () => {
    expect(sectionDrawing("Gardening")).toBe("ornament");
  });
});
