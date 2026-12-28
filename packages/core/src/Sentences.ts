/**
 * Where a sentence may end, with the quotation mark or bracket that closes it, and the first character of what follows.
 * Chinese and Japanese put no space between sentences.
 */
const possibleEnd = /(?:[.!?…؟۔।॥]["'”’»)\]]*(?=\s+["'“”‘„«([¿¡]*([^\s"'“”‘„«([¿¡]))|[。！？][”’」』）]*(?=.))/gu;
/** What comes right before a full stop. */
const lastWord = /[^\s"'“”‘„«([]*$/u;
/** An initial, a number that a full stop turns into "3rd" in some languages, or a form such as "U.S." or "e.g.". */
const shortForm = /^(?:\D|\d{1,2}|[^.]{1,2}(?:\.[^.]{1,2})+)$/u;
/** Letters of the scripts without capitals. They all come after the Latin, Greek and Cyrillic ones. */
const withoutCapitals = /[^\u0000-\u058f\u2000-\u2bff]/u;
/** Short forms that a name or a number often follows, in the languages readers' sources are likeliest to be in. */
const shortened = new Set(
  (
    "Mr Mrs Ms Dr Prof St Mt Rev Hon Gov Gen Sen Rep Lt Col Sgt Capt Cmdr Sr Jr Inc Ltd Co Corp Dept No Nos vs al " +
    "Jan Feb Mar Apr Jun Jul Aug Sep Sept Oct Nov Dec Fig Vol Nr Hr Fr Str bzw ca evtl Mio Mrd " +
    "dhr mevr mr mw drs ir ing nr blz resp MM Mme Mlle Sra Srta Ud Uds Dña Sn Doç Yrd Av"
  ).split(" "),
);
/** A text that stops here was cut short. */
const brokenOff = /[,;:–—-]\s*$/;

/**
 * Whether a sentence can start with this character: a number, a capital or a letter that has none. Written out, because
 * a pattern for all capitals (\p{Lu}) adds thousands of ranges to the app's code.
 */
function canStart(character: string): boolean {
  return /\d/.test(character) || character !== character.toLowerCase() || withoutCapitals.test(character);
}

function sentenceEnds(text: string): number[] {
  const ends = [...text.matchAll(possibleEnd)]
    .filter(({ 0: mark, 1: next, index }) => {
      const [word] = lastWord.exec(text.slice(0, index)) as RegExpExecArray;
      const isShort = mark.startsWith(".") && (shortForm.test(word) || shortened.has(word));
      return !isShort && (next === undefined || canStart(next));
    })
    .map(({ 0: mark, index }) => index + mark.length);
  return brokenOff.test(text) ? ends : [...ends, text.length];
}

/** As many of a text's first sentences as fit, and never part of one; null when not even the first does. */
export function wholeSentences(text: string, fits: (part: string) => boolean): string | null {
  let longest: string | null = null;
  for (const end of sentenceEnds(text)) {
    const part = text.slice(0, end);
    if (!fits(part)) {
      break;
    }
    longest = part;
  }
  return longest;
}
