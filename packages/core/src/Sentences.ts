/**
 * Where a sentence may end, with the quotation mark or bracket that closes it, and the first character of what follows.
 * Chinese and Japanese put no space between sentences.
 */
const possibleEnd = /(?:[.!?…؟۔।॥]["'”’»)\]]*(?=\s+["'“”‘„«([¿¡]*([^\s"'“”‘„«([¿¡]))|[。！？][”’」』）]*(?=.))/gu;
/** What comes right before a full stop. */
const lastWord = /[^\s"'“”‘„«([]*$/u;
/**
 * A word that is short by its form: an initial, a number that a full stop turns into "3rd" in some languages, doubled
 * capitals ("EE. UU."), "U.S." or "e.g.", or a few letters without a vowel ("dhr.", "Sgt.").
 */
const shortForm =
  /^(?:\D|\d{1,3}|([A-Z])\1|[^.]{1,2}(?:\.[^.]{1,2})+|[b-df-hj-np-tv-xz]{2,5}|[B-DF-HJ-NP-TV-XZ][b-df-hj-np-tv-xz]{1,4})$/u;
/** Letters of the scripts without capitals. They all come after the Latin, Greek and Cyrillic ones. */
const withoutCapitals = /[^\u0000-\u058f\u2000-\u2bff]/u;
/**
 * Other short forms that a name or a number often follows, in the languages readers' sources are likeliest to be in.
 * Some are words, too, such as "art": where it isn't sure, a sentence doesn't end. Those with a capital count only
 * with one, because "op", "hon" and "sig" often end a sentence in Dutch, Swedish and Danish.
 */
const shortened = new Set(
  // Titles, companies and places in English
  (
    "prof rev Hon gov gen sen rep lieut col capt maj adm supt det inc co corp dept ave no nos sec al fig vol approx " +
    "calif ariz ala ark colo conn fla ill ind mass mich minn miss mont neb nev okla ore penn tenn tex va wash wis wyo " +
    // Months, also in Dutch and German
    "jan feb mar apr jun jul aug sep sept oct okt nov dec dez " +
    // Dutch and German
    "mevr ir ing bijv incl excl enz evt max min resp ca evtl mio abs art inkl exkl gem sog geb gest dipl univ " +
    // French, Spanish, Portuguese and Italian
    "mme mlle av env sra srta dra dña ud uds núm pág avda gral exmo Sig dott avv pag " +
    // Turkish
    "doç öğr gör Op uzm mah cad sok apt müh şti " +
    // Russian, Ukrainian, Greek and Hindi
    "проф акад ул им пр стр тыс млн млрд руб св гр вул ім δρ αρ πρ डॉ प्रो पं"
  ).split(" "),
);
/** What closes each quotation mark or bracket. A mark that closes nothing opens: ”so” in Swedish, »so« in German. */
const closedBy: Record<string, string> = {
  "“": "”",
  "”": "”",
  "„": "“”",
  "‘": "’",
  '"': '"',
  "«": "»",
  "»": "«",
  "(": ")",
  "[": "]",
  "「": "」",
  "『": "』",
  "（": "）",
};
/** A text that stops here was cut short. In Greek ";" is the question mark. */
const brokenOff = /(?:[,،:–—-]|(?<![\u0370-\u03ff]);)\s*$/;

function isLetter(character: string): boolean {
  return character.toLowerCase() !== character.toUpperCase();
}

/**
 * Whether a sentence can start with this character: a number, a capital or a letter that has none. Written out, because
 * a pattern for all capitals (\p{Lu}) adds thousands of ranges to the app's code.
 */
function canStart(character: string): boolean {
  return /\d/.test(character) || character !== character.toLowerCase() || withoutCapitals.test(character);
}

/** Whether every quotation mark and bracket is closed: words cut out of a quotation would lose who said them. */
function isClosed(text: string): boolean {
  const open: string[] = [];
  for (const [character, next = ""] of text.matchAll(/["“”„‘’«»()[\]「」『』（）](?=(.?))/gsu)) {
    const closes = open.at(-1)?.includes(character) === true && !(character === "’" && isLetter(next));
    if (closes) {
      open.pop();
    } else if (closedBy[character] !== undefined) {
      open.push(closedBy[character]);
    }
  }
  return open.length === 0;
}

function sentenceEnds(text: string): number[] {
  const ends = [...text.matchAll(possibleEnd)]
    .filter(({ 0: mark, 1: next, index }) => {
      const [word] = lastWord.exec(text.slice(0, index)) as RegExpExecArray;
      const isShort =
        mark.startsWith(".") && (shortForm.test(word) || shortened.has(word) || shortened.has(word.toLowerCase()));
      return !isShort && (next === undefined || canStart(next)) && isClosed(text.slice(0, index + mark.length));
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
