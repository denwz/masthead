import { describe, expect, it, jest } from "@jest/globals";

import { contrast } from "../testing/Contrast";
import { dayEdition, nightEdition } from "../tokens/Palette";

const { readFileSync } = jest.requireActual<{ readFileSync(file: string): Uint8Array }>("node:fs");

type Speck = { red: number; green: number; blue: number; opacity: number };

/** The parts of a PNG file by their four-letter names: each is its length, its name, its data and four bytes more. */
function partsOf(png: Uint8Array): Map<string, Uint8Array> {
  const parts = new Map<string, Uint8Array>();
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  for (let start = 8; start < png.length;) {
    const length = view.getUint32(start);
    const name = String.fromCharCode(...png.subarray(start + 4, start + 8));
    parts.set(name, png.subarray(start + 8, start + 8 + length));
    start += length + 12;
  }
  return parts;
}

/** Every colour of a tile: it is stored as a short list of them. */
function specks(file: string): Speck[] {
  const parts = partsOf(readFileSync(`src/grain/${file}`));
  const colours = parts.get("PLTE") ?? new Uint8Array();
  const opacities = parts.get("tRNS") ?? new Uint8Array();
  return Array.from({ length: colours.length / 3 }, (_, index) => ({
    red: colours[3 * index] as number,
    green: colours[3 * index + 1] as number,
    blue: colours[3 * index + 2] as number,
    opacity: (opacities[index] ?? 255) / 255,
  }));
}

/** The paper with a speck on it. */
function printedOn(paper: string, { red, green, blue, opacity }: Speck): string {
  const channel = (start: number, speck: number): string =>
    Math.round(parseInt(paper.slice(start, start + 2), 16) * (1 - opacity) + speck * opacity)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(1, red)}${channel(3, green)}${channel(5, blue)}`;
}

describe.each([
  { edition: "day", palette: dayEdition },
  { edition: "night", palette: nightEdition },
])("the grain of the $edition paper", ({ edition, palette }) => {
  const files = ["", "@2x", "@3x"].map((scale) => `${edition}${scale}.png`);

  it.each(files)("leaves every text easy to read on all specks of %s", (file) => {
    const papers = specks(file).map((speck) => printedOn(palette.paper, speck));
    expect(new Set(papers).size).toBeGreaterThan(2);
    for (const tone of ["ink", "muted", "accent"] as const) {
      expect(Math.min(...papers.map((paper) => contrast(palette[tone], paper)))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(files)("is so light that no speck of %s stands out", (file) => {
    for (const speck of specks(file)) {
      expect(contrast(palette.paper, printedOn(palette.paper, speck))).toBeLessThan(1.15);
    }
  });
});
