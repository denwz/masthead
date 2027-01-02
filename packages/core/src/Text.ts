import type { Article } from "./Domain.ts";

/** A 64-bit SimHash as two unsigned 32-bit halves, so it needs no BigInt. */
export type Fingerprint = readonly [number, number];

export const usableStandfirstMinCharacters = 80;

const stopwords = new Set(
  (
    "the and for are but not you all any can had her was one our out has him his how its may who did get " +
    "let say she too use that with have this will your from they been more when were what than then them " +
    "into only over also some such very would could should about after their there which while where being " +
    "says said just like upon onto amid among"
  ).split(" "),
);

/**
 * A letter or digit, with the vowel signs and accents that belong to it. Patterns with a class such as \p{L} are built
 * while the app runs: written as /…/, each class adds about 5 KB to the app's code (ADR 0002, condition 5).
 */
const wordPattern = new RegExp(String.raw`[\p{L}\p{N}][\p{L}\p{N}\p{Mn}\p{Mc}]*`, "gu");
/** The wide and narrow forms that East Asian type gives to ordinary letters. */
const wideForms = /[\uFF00-\uFFEF]+/g;
/**
 * What writers of the same word may leave out: Hebrew and Arabic vowel signs and marks of honour, the line that
 * stretches an Arabic word, and the invisible characters that join letters or choose how one is drawn. The one
 * that parts letters goes only beside an Indian vowel sign: in Persian it stands before an ending, as in کتاب‌ها.
 */
const optionalSigns = new RegExp(
  String.raw`[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u200D\uFE00-\uFE0F]|(?<=\p{M})\u200C|\u200C(?=\p{M})`,
  "gu",
);
/** Arabic letters that keyboards and writers use for one another. Not ى and ي, which tell على (on) from علي (Ali). */
const arabicSpellings: Record<string, string> = { أ: "ا", إ: "ا", آ: "ا", ٱ: "ا", ی: "ي", ک: "ك" };
const arabicVariant = /[أإآٱیک]/g;
/** The dotless ı, and the i with a loose dot that İ becomes in small letters. */
const turkishI = /ı|i\u0307/g;
/** Western letters, each with its accent built in, and ordinary punctuation: such a text needs no respelling. */
const plainText = /^[\u0000-\u012F\u2010-\u2027]*$/;
/**
 * A letter with its marks in the scripts written without spaces between words: Chinese, Japanese, Thai, Lao,
 * Khmer and Burmese.
 */
const unspacedLetter = new RegExp(
  String.raw`[\p{scx=Hani}\p{scx=Hira}\p{scx=Kana}\p{scx=Thai}\p{scx=Laoo}\p{scx=Khmr}\p{scx=Mymr}]\p{M}*`,
  "gu",
);
/** Endings that look plural but are not: crisis, virus, address, bus. */
const notPlural = /(?:ss|us|is)$/;

/** The text in small letters, with every word spelled one way. */
function respelled(text: string): string {
  if (plainText.test(text)) {
    return text.toLowerCase();
  }
  return text
    .replace(wideForms, (wide) => wide.normalize("NFKC"))
    .normalize("NFC")
    .toLowerCase()
    .replace(optionalSigns, "")
    .replace(arabicVariant, (letter) => arabicSpellings[letter] as string)
    .replace(turkishI, "i");
}

/** The words of a text in small letters, without what stands between them. */
export function tokens(text: string): string[] {
  return respelled(text).match(wordPattern) ?? [];
}

function folded(word: string): string {
  return word.length >= 4 && word.endsWith("s") && !notPlural.test(word) ? word.slice(0, -1) : word;
}

/** The significant words of a text: lowercased, at least 3 characters, no stopwords, simple plurals folded. */
export function terms(text: string): Set<string> {
  return new Set(
    tokens(text)
      .filter((word) => word.length >= 3 && !stopwords.has(word))
      .map(folded),
  );
}

export function fnv1a(text: string, offsetBasis: number): number {
  let hash = offsetBasis;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/** One 32-bit half of a SimHash: each bit is set when most words' hashes have it set. */
function simhashHalf(words: string[], offsetBasis: number): number {
  const hashes = words.map((word) => fnv1a(word, offsetBasis));
  let half = 0;
  for (let bit = 0; bit < 32; bit += 1) {
    let weight = 0;
    for (const hash of hashes) {
      weight += (hash >>> bit) & 1 ? 1 : -1;
    }
    if (weight > 0) {
      half |= 1 << bit;
    }
  }
  return half >>> 0;
}

/** A SimHash over the words of a text: near-identical texts get fingerprints a few bits apart. */
export function simhash(text: string): Fingerprint {
  const words = tokens(text);
  return [simhashHalf(words, 0x811c9dc5), simhashHalf(words, 0x050c5d1f)];
}

function popcount(value: number): number {
  let bits = value - ((value >>> 1) & 0x55555555);
  bits = (bits & 0x33333333) + ((bits >>> 2) & 0x33333333);
  return (Math.imul((bits + (bits >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24) & 0xff;
}

/** How many of the 64 bits differ. */
export function hamming(a: Fingerprint, b: Fingerprint): number {
  return popcount((a[0] ^ b[0]) >>> 0) + popcount((a[1] ^ b[1]) >>> 0);
}

/** Words in the one spelling that phrases are compared in, with a space around each. */
export type PhraseWords = string & { readonly comparedAs: "phrase words" };

/** The words a phrase is looked for in. Where a script has no spaces, each letter is one, so a phrase is found anywhere. */
export function phraseWords(text: string): PhraseWords {
  const spelled = respelled(text);
  const parted = plainText.test(spelled) ? spelled : spelled.replace(unspacedLetter, " $& ");
  const words = (parted.match(wordPattern) ?? []).map(folded);
  return (words.length === 0 ? "" : ` ${words.join(" ")} `) as PhraseWords;
}

/** Whether the phrase's words stand together among these. */
export function holdsPhrase(words: PhraseWords, phrase: PhraseWords): boolean {
  return phrase !== "" && words.includes(phrase);
}

/** Whether the phrase's words appear together in the text, ignoring case, punctuation and simple plurals. */
export function containsPhrase(text: string, phrase: string): boolean {
  return holdsPhrase(phraseWords(text), phraseWords(phrase));
}

/** Shared terms over all terms; 0 when both sets are empty. */
export function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  let shared = 0;
  for (const term of a) {
    if (b.has(term)) {
      shared += 1;
    }
  }
  const union = a.size + b.size - shared;
  return union === 0 ? 0 : shared / union;
}

/**
 * The mark a feed puts at the end of an excerpt it cut short: an ellipsis, "[…]", "Read more" and the like.
 * "read more" in small letters counts only where a sentence has ended: "wants children to read more." is the
 * writer's own. What stands before such a mark is captured, to be kept.
 */
export const truncationMark = new RegExp(
  String.raw`(?:…|\.\.\.|\[…\]|\[\.\.\.\]|\b(?:R(?:ead|EAD) [Mm](?:ore|ORE)|C(?:ontinue|ONTINUE) [Rr](?:eading|EADING))|(^|[^\p{L}\p{N}\s,;'’-]\s*)(?:read more|continue reading))\W*$`,
  "u",
);

/** A text without the marks a feed left where it cut it short. */
export function withoutTruncationMark(text: string): string {
  let kept = text.trimEnd();
  while (truncationMark.test(kept)) {
    kept = kept.replace(truncationMark, "$1").trimEnd();
  }
  return kept;
}

/**
 * The standfirst as the Article view prints it: the feed's own words, and when the feed cut them short,
 * one ellipsis in place of whatever marks it left (spec 006).
 */
export function articleStandfirst(article: Pick<Article, "standfirst" | "excerptTruncated">): string | null {
  const { standfirst } = article;
  if (standfirst === null || !article.excerptTruncated) {
    return standfirst;
  }
  return `${withoutTruncationMark(standfirst)}…`;
}

/** A standfirst worth printing: long enough, not the headline again, and not cut short by the feed. */
export function isUsableStandfirst(article: Pick<Article, "title" | "standfirst" | "excerptTruncated">): boolean {
  const { standfirst } = article;
  return (
    standfirst !== null &&
    standfirst.length >= usableStandfirstMinCharacters &&
    standfirst.toLowerCase() !== article.title.toLowerCase() &&
    !article.excerptTruncated
  );
}
