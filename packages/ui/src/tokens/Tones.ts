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

export const dayEdition: Palette = {
  paper: "#ECEAE3",
  ink: "#1C1B19",
  muted: "#5E5B53",
  rule: "#BDB9AE",
  accent: "#23395B",
  imageWash: "#D9D6CC",
  spot: "#EDA156",
};

/** The night edition: the same tones for reading in the dark. */
export const nightEdition: Palette = {
  paper: "#1B1B19",
  ink: "#E4E0D5",
  muted: "#9C978B",
  rule: "#3B3A36",
  accent: "#93AACB",
  imageWash: "#2A2A27",
  spot: "#A9602A",
};
