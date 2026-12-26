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

/** Widest the paper itself gets, in points, padding included: the Front Page and the Sections. */
export const paperMeasure = 620;

/** Side of the small square picture beside a story's text, in points. */
export const smallPictureSize = 112;

/** Window width from which the paper uses the tablet layout. */
export const tabletBreakpoint = 700;

/** Text scale from which multi-column rows collapse to a single column. */
export const singleColumnFontScale = 1.5;

/** Smallest height of anything the reader taps, in points (Apple's minimum hit target). */
export const touchTarget = 44;

/** Opacity of a story, Section or button while it is held down. */
export const pressedOpacity = 0.6;

/** Corner radius of a button: square enough to read as print. */
export const buttonCornerRadius = 2;

/** Width of the label column in the "Why is this here?" ledger: room for "Reported by" in the byline face. */
export const ledgerLabelWidth = 84;
