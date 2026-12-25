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

/** About how wide a text is on one line, in points. */
export function textWidth(text: string, size: number): number {
  let width = 0;
  for (const character of text) {
    width += characterShare(character) * size;
  }
  return width;
}

/** About how wide the widest part is that can't be broken over two lines. */
export function widestWord(text: string, size: number): number {
  return Math.max(0, ...(text.match(pieces) ?? []).map((piece) => textWidth(piece.trimEnd(), size)));
}

/** About how many lines a text takes in a column. */
export function lineCount(text: string, size: number, columnWidth: number): number {
  let lines = 1;
  let used = 0;
  for (const piece of text.match(pieces) ?? []) {
    if (used > 0 && used + textWidth(piece.trimEnd(), size) > columnWidth) {
      lines += 1;
      used = 0;
    }
    used += textWidth(piece, size);
  }
  return lines;
}
