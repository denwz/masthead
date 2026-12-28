import { describe, expect, it } from "@jest/globals";

import { paperSpacing } from "./Layout";

describe("paperSpacing", () => {
  it.each([
    [402, 16, 16],
    [599, 16, 16],
    [600, 28, 22],
    [834, 28, 22],
    [1000, 32, 22],
    [1376, 32, 22],
  ])("in a window of %d points gives margins of %d and %d between columns", (windowWidth, margin, columnGap) => {
    expect(paperSpacing(windowWidth)).toEqual({ margin, columnGap });
  });
});
