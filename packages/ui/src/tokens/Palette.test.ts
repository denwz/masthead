import { describe, expect, it } from "@jest/globals";

import { dayEdition, nightEdition, paletteFor } from "./Palette";

describe("paletteFor", () => {
  it("uses the day edition in light mode", () => {
    expect(paletteFor("light")).toBe(dayEdition);
  });

  it("uses the night edition in dark mode", () => {
    expect(paletteFor("dark")).toBe(nightEdition);
  });

  it("uses the day edition when the system gives no preference", () => {
    expect(paletteFor(null)).toBe(dayEdition);
    expect(paletteFor(undefined)).toBe(dayEdition);
  });

  it("defines the same tones for day and night", () => {
    expect(Object.keys(nightEdition).sort()).toEqual(Object.keys(dayEdition).sort());
  });
});
