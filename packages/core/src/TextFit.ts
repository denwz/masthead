/** One kind of text as the paper sets it, in points at the default text size. */
export type TypeSize = { size: number; lineHeight: number };

/** Characters by how wide they are, as a share of the text size: averages of the paper's two reading faces. */
const narrow = new Set("iljtfrIıİ.,:;'’‘!|()- ");
const wide = new Set("mwMWÆŒ@—%&");
const shares = { narrow: 0.31, wide: 0.88, capital: 0.7, other: 0.545, square: 1 };

/** Scripts written without spaces, where a line can break after any character: Thai to Khmer, then Chinese and Japanese. */
const spaceless = "\\u0e00-\\u0eff\\u1000-\\u109f\\u1780-\\u17ff";
const square = "\\u3000-\\u30ff\\u3400-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef";
const squareCharacter = new RegExp(`[${square}]`);
/** What stays together on a line, with the space after it: a line breaks after a space, a hyphen or a dash. */
const pieces = new RegExp(`[${spaceless}${square}]\\s*|[^\\s\\-–—${spaceless}${square}]+[\\-–—]?\\s*|[\\-–—]\\s*`, "g");

function characterShare(character: string): number {
  if (narrow.has(character)) {
    return shares.narrow;
  }
  if (wide.has(character)) {
    return shares.wide;
  }
  if (squareCharacter.test(character)) {
    return shares.square;
  }
  return character === character.toLowerCase() ? shares.other : shares.capital;
}

/** A text in the parts a line can't break inside of: how wide each is, and with the space after it, for a size of 1. */
export type MeasuredText = readonly { width: number; withSpace: number }[];

/** Measures a text once for every size and width it is tried at. */
export type MeasureText = (text: string) => MeasuredText;

/** About how wide a text is on one line, in points. */
export function textWidth(text: string, size: number): number {
  let share = 0;
  for (const character of text) {
    share += characterShare(character);
  }
  return share * size;
}

/** Measures texts and remembers them, because working out one page tries the same stories in many places. */
export function rememberingMeasure(): MeasureText {
  const known = new Map<string, MeasuredText>();
  return (text) => {
    const measured =
      known.get(text) ??
      (text.match(pieces) ?? []).map((piece) => ({
        width: textWidth(piece.trimEnd(), 1),
        withSpace: textWidth(piece, 1),
      }));
    known.set(text, measured);
    return measured;
  };
}

/** About how wide the widest part is that can't be broken over two lines. */
export function widestWord(text: MeasuredText, size: number): number {
  return Math.max(0, ...text.map(({ width }) => width)) * size;
}

/** About how many lines a text takes in a column. A word wider than the column breaks over as many as it needs. */
export function lineCount(text: MeasuredText, size: number, columnWidth: number): number {
  const lineWidth = columnWidth / size;
  let lines = 1;
  let used = 0;
  for (const { width, withSpace } of text) {
    if (used > 0 && used + width > lineWidth) {
      lines += 1;
      used = 0;
    }
    used += withSpace;
    if (width > lineWidth) {
      const wholeLines = Math.floor(width / lineWidth);
      lines += wholeLines;
      used -= wholeLines * lineWidth;
    }
  }
  return lines;
}

/** Widths are estimates, so a name gets this much more room than it is thought to need. */
const roomForNames = 1.08;

/** Where names stand next to each other: how wide the space is, and what each name needs at least, in points. */
export type NameRow = { width: number; gap: number; narrowest: number; size: number };

/**
 * How many names stand on one line, so that no word of a name is broken. When they need more lines, those hold about as
 * many each: five names stand as three and two, not as four and one.
 */
export function namesPerLine(names: readonly string[], { width, gap, narrowest, size }: NameRow): number {
  const measure = rememberingMeasure();
  const needed = Math.max(narrowest, ...names.map((name) => widestWord(measure(name), size * roomForNames)));
  const fitting = Math.max(Math.floor((width + gap) / (needed + gap)), 1);
  return Math.ceil(names.length / Math.ceil(names.length / fitting));
}
