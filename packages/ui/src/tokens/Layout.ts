export const space = {
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
  xxl: 36,
} as const;

/** Widest a column of reading text gets, in points, padding included (about 66 characters of body text). */
export const articleMeasure = 620;

/** Window width from which the paper uses the tablet layout. */
export const tabletBreakpoint = 700;

/** Text scale from which multi-column rows collapse to a single column. */
export const singleColumnFontScale = 1.5;
