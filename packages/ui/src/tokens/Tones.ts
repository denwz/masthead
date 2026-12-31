export type Palette = {
  paper: string;
  ink: string;
  muted: string;
  rule: string;
  accent: string;
  imageWash: string;
  /** The second tone of the drawings. */
  spot: string;
};

/** What a text or a line may be printed in: every tone but the drawings' second one, which is too light to read. */
export type PaletteTone = Exclude<keyof Palette, "spot">;

/** Newsprint, black ink and a wine red for what the reader can tap (docs/specs/026-the-morning-broadsheet.md). */
export const dayEdition: Palette = {
  paper: "#EFEEE8",
  ink: "#141413",
  muted: "#55544E",
  rule: "#B5B3AA",
  accent: "#7A1C2A",
  imageWash: "#E4E2D9",
  spot: "#C9C5B6",
};

/** The night edition: the same tones for reading in the dark. */
export const nightEdition: Palette = {
  paper: "#131312",
  ink: "#EBE8DF",
  muted: "#A9A69B",
  rule: "#45433D",
  accent: "#EBA0AA",
  imageWash: "#201F1D",
  spot: "#5C594F",
};
