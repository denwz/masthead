export type Palette = {
  paper: string;
  ink: string;
  muted: string;
  rule: string;
  accent: string;
  imageWash: string;
  /** The amber of the drawings (docs/specs/016-a-warmer-paper.md, item 1). */
  spot: string;
};

/** What a text or a line may be printed in: every tone but the drawings' amber, which is too light to read. */
export type PaletteTone = Exclude<keyof Palette, "spot">;

/** Warm paper: light cream-grey, brown-black ink and one green accent (docs/specs/016-a-warmer-paper.md, item 1). */
export const dayEdition: Palette = {
  paper: "#F1E9D9",
  ink: "#221E17",
  muted: "#615A4B",
  rule: "#C5BAA3",
  accent: "#1D5A45",
  imageWash: "#DFD5C0",
  spot: "#EDA156",
};

/** The night edition: the same tones for reading in the dark, on warm charcoal. */
export const nightEdition: Palette = {
  paper: "#1B1A16",
  ink: "#EEE4CD",
  muted: "#AFA287",
  rule: "#474132",
  accent: "#8CC5A8",
  imageWash: "#2B2820",
  spot: "#A9602A",
};
