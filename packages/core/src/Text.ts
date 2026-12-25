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

const wordPattern = /[\p{L}\p{N}]+/gu;
/** Endings that look plural but are not: crisis, virus, address, bus. */
const notPlural = /(?:ss|us|is)$/;

/** The words of a text in small letters, without what stands between them. */
export function tokens(text: string): string[] {
  return text.toLowerCase().match(wordPattern) ?? [];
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

function fnv1a(text: string, offsetBasis: number): number {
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

/** Whether the phrase's words appear together in the text, ignoring case, punctuation and simple plurals. */
export function containsPhrase(text: string, phrase: string): boolean {
  const wanted = tokens(phrase).map(folded);
  return wanted.length > 0 && ` ${tokens(text).map(folded).join(" ")} `.includes(` ${wanted.join(" ")} `);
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
export const truncationMark =
  /(?:…|\.\.\.|\[…\]|\[\.\.\.\]|\b(?:R(?:ead|EAD) [Mm](?:ore|ORE)|C(?:ontinue|ONTINUE) [Rr](?:eading|EADING))|(^|[^\p{L}\p{N}\s,;'’-]\s*)(?:read more|continue reading))\W*$/u;

/**
 * The standfirst as the Article view prints it: the feed's own words, and when the feed cut them short,
 * one ellipsis in place of whatever marks it left (spec 006).
 */
export function articleStandfirst(article: Pick<Article, "standfirst" | "excerptTruncated">): string | null {
  const { standfirst } = article;
  if (standfirst === null || !article.excerptTruncated) {
    return standfirst;
  }
  let text = standfirst.trimEnd();
  while (truncationMark.test(text)) {
    text = text.replace(truncationMark, "$1").trimEnd();
  }
  return `${text}…`;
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
