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
