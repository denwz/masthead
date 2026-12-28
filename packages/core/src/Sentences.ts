/**
 * Where a sentence may end, with the quotation mark or bracket that closes it. What follows starts with a capital, a
 * number or a letter of a script without capitals. Chinese and Japanese put no space between sentences.
 */
const possibleEnd =
  /(?:[.!?…؟۔।॥]["'”’»)\]]*(?=\s+["'“”‘„«([¿¡]*[\p{Lu}\p{Lt}\p{Lo}\p{N}])|[。！？][”’」』）]*(?=.))/gu;
/** What comes right before a full stop. */
const lastWord = /[^\s"'“”‘„«([]*$/u;
/** An initial, a form such as "U.S." or "e.g.", or a number that a full stop turns into "3rd" in some languages. */
const shortForm = /^(?:\p{L}|\p{L}{1,2}(?:\.\p{L}{1,2})+|\p{N}{1,2})$/u;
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

function sentenceEnds(text: string): number[] {
  const ends = [...text.matchAll(possibleEnd)]
    .filter(({ 0: mark, index }) => {
      const [word] = lastWord.exec(text.slice(0, index)) as RegExpExecArray;
      return !mark.startsWith(".") || !(shortForm.test(word) || shortened.has(word));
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
