import { paperWidth } from "../Columns.ts";
import type { LayoutOptions } from "../Layout.ts";

const summary = { size: 15, lineHeight: 21 };
const credit = { size: 12, lineHeight: 15 };

/** The paper on an iPhone 402 points wide at the default text size, in sizes like the app's. */
export const phonePage: LayoutOptions = {
  width: 370,
  columnGap: 16,
  fontScale: 1,
  smallPicture: { width: 128, aboveFrom: 1.5 },
  measures: {
    lead: { size: 32, lineHeight: 36, maxScale: 1.5, above: { size: 19, maxScale: 2 } },
    sectionLead: { size: 29, lineHeight: 32, maxScale: 1.5, above: { size: 15, maxScale: 2 } },
    brief: { size: 17, lineHeight: 21, maxScale: 2, above: { size: 12, maxScale: 2 } },
    across: {
      headline: { size: 21, lineHeight: 25, maxScale: 2, above: { size: 15, maxScale: 2 } },
      summary,
      credit,
      gap: 8,
      padding: 16,
    },
    column: {
      headline: { size: 18, lineHeight: 21, maxScale: 2, above: { size: 14, maxScale: 2 } },
      summary: { size: 14, lineHeight: 19 },
      credit,
      gap: 8,
      padding: 12,
    },
  },
};

/** The longest line of text on a wide page. */
export const longestLine = 620;

/** The paper in a window so wide, with margins and gaps like the app's: the wide page from 600 points up. */
export function pageIn(windowWidth: number, fontScale = 1): LayoutOptions {
  if (windowWidth < 600) {
    return { ...phonePage, width: windowWidth - 32, fontScale };
  }
  const columnGap = 22;
  const room = Math.min(windowWidth, 1440) - 2 * (windowWidth < 1000 ? 28 : 32);
  const { lead, sectionLead, across } = phonePage.measures;
  return {
    ...phonePage,
    width: paperWidth(room, columnGap, fontScale, longestLine),
    columnGap,
    fontScale,
    wide: {
      longestLine,
      main: {
        front: { ...across, headline: lead, summary: { size: 19, lineHeight: 27 }, padding: 12 },
        section: { ...across, headline: sectionLead, padding: 12 },
      },
    },
  };
}
