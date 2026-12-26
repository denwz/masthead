import { describe, expect, it } from "@jest/globals";

import { dayEdition, nightEdition, paletteFor } from "./Palette";

/** Relative luminance of "#RRGGBB" (WCAG 2.2). */
function luminance(colour: string): number {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(colour.slice(start, start + 2), 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)) as [
    number,
    number,
    number,
  ];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: string, other: string): number {
  const [darker, lighter] = [luminance(one), luminance(other)].sort((a, b) => a - b) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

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

describe("contrast", () => {
  const editions = [
    { edition: "day", palette: dayEdition },
    { edition: "night", palette: nightEdition },
  ];
  const textTones = ["ink", "muted", "accent"] as const;

  it.each(editions.flatMap((entry) => textTones.map((tone) => ({ ...entry, tone }))))(
    "of $tone on the $edition paper is at least 4.5 to 1",
    ({ palette, tone }) => {
      expect(contrast(palette[tone], palette.paper)).toBeGreaterThanOrEqual(4.5);
    },
  );
});
