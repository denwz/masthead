export type Palette = {
  paper: string;
  ink: string;
  muted: string;
  rule: string;
  accent: string;
  imageWash: string;
};

export type PaletteTone = keyof Palette;

/** Warm paper: cream, brown-black ink and one green accent (docs/specs/016-a-warmer-paper.md, item 1). */
export const dayEdition: Palette = {
  paper: "#F5E8CF",
  ink: "#221E17",
  muted: "#645843",
  rule: "#CDBB98",
  accent: "#1D5A45",
  imageWash: "#E4D4B4",
};

/** The night edition: the same tones for reading in the dark, on warm charcoal. */
export const nightEdition: Palette = {
  paper: "#1B1A16",
  ink: "#EEE4CD",
  muted: "#AFA287",
  rule: "#474132",
  accent: "#8CC5A8",
  imageWash: "#2B2820",
};
