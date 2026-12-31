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
export const paperMeasure = 1440;

/** Room between two columns of the paper, in points, with a hairline in its middle. */
export const columnGap = space.l;

/** Window width from which the paper is set as one wide page (docs/specs/019-one-wide-page.md). */
export const widePageFrom = 600;

/** The paper's margins and the room between its columns, in points, for the width of the window. */
export function paperSpacing(windowWidth: number): { margin: number; columnGap: number } {
  if (windowWidth < widePageFrom) {
    return { margin: space.l, columnGap };
  }
  return { margin: windowWidth < 1000 ? 28 : 32, columnGap: 22 };
}

/** Side of the small square picture beside a story's text, in points. */
export const smallPictureSize = 112;

/** Width of a drawing in points, by where it stands (docs/specs/016-a-warmer-paper.md, item 9). */
export const drawingWidth = { section: 78, opening: 62, dayInSmall: 44, end: 150 } as const;

/** A drawing's height for its width: they all share one box. */
export const drawingAspectRatio = 80 / 72;

/** Text scale from which what stands side by side goes under each other: a small picture, a label and its value. */
export const singleColumnFontScale = 1.5;

/** Smallest height of anything the reader taps, in points (Apple's minimum hit target). */
export const touchTarget = 44;

/** Opacity of a story, Section or button while it is held down. */
export const pressedOpacity = 0.6;

/** Corner radius of a button: square enough to read as print. */
export const buttonCornerRadius = 2;

/** Width of the label column in the "Why is this here?" ledger: room for "Reported by" in the byline face. */
export const ledgerLabelWidth = 84;

/** Side of a crossword's square, in points: the widest it gets, and the narrowest on the smallest iPhone. */
export const crosswordSquare = { widest: 64, narrowest: 32 } as const;

/** Room between two letter keys of a game, in points. */
export const keyGap = space.xs;
