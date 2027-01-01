import { constants } from "./Constants.ts";
import { tokens } from "./Text.ts";

/** A word as it is written, with the ending that Turkish parts from a name: "Konya'da". */
const writtenWord = new RegExp(String.raw`[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['’](\p{L}{2,}))?`, "gu");
const capital = new RegExp(String.raw`^\p{Lu}`, "u");
const hyphen = /[-‐‑]/;
/** Marks after which any word may have a capital. */
const startsAnew = /[^\s,]/u;
/**
 * German gives every noun a capital, so there names are told by the word before them. "Bei" and "nach" stand before a
 * place, "bei Kassel", but more often before what happened, "nach Brand".
 */
const germanBefore = {
  name: new Set(["in", "im", "aus", "nahe"]),
  nameOrCause: new Set(["bei", "nach"]),
  /** What has an article is a thing: "in einem Wohnhaus". So does "der Iran", which is why "im Iran" isn't doubted. */
  thing: new Set(["der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "eines"]),
};

const { event } = constants;

type Written = {
  key: string;
  /** The whole word, in small letters. */
  word: string;
  hasCapital: boolean;
  isFirst: boolean;
  /** The first word, with a colon after it: a place, as in "Kassel: Radfahrer stirbt", or a subject. */
  opens: boolean;
  hasEnding: boolean;
  /** Part of a longer word: "Berlin" in "Berlin-Marathon". */
  hasHyphen: boolean;
  previous: string;
};

/** What joining compares of a story: the names in its headline, and all its words. */
export type Named = { names: ReadonlySet<string>; words: ReadonlySet<string> };

function written(text: string, keyOf: (word: string) => string): Written[] {
  let end = 0;
  let previous = "";
  return [...text.matchAll(writtenWord)].map((match) => {
    const [whole, ending] = match;
    const between = text.slice(end, match.index);
    const word = ending === undefined ? whole : whole.slice(0, -ending.length - 1);
    const found = {
      key: keyOf(tokens(word).join("")),
      word: word.toLowerCase(),
      hasCapital: capital.test(word),
      isFirst: end === 0 || startsAnew.test(between),
      opens: end === 0 && text[match.index + whole.length] === ":",
      hasEnding: ending !== undefined,
      hasHyphen: hyphen.test(text[match.index + whole.length] ?? ""),
      previous: between.trim() === "" ? previous : "",
    };
    end = match.index + whole.length;
    previous = whole.toLowerCase();
    return found;
  });
}

/** "Three Killed in Memphis Nightclub Shooting": such a headline doesn't show which words are names. */
function hasAllCapitals(headline: readonly Written[]): boolean {
  const long = headline.filter(({ key, isFirst }) => key.length > 3 && !isFirst);
  return (
    long.length >= event.minLongWords &&
    long.filter(({ hasCapital }) => hasCapital).length >= event.nameCapitals * long.length
  );
}

function germanNames(
  headlines: readonly Written[][],
  summaries: readonly Written[][],
  mayBeName: (word: Written) => boolean,
): Written[][] {
  const all = [...headlines, ...summaries].flat();
  const countAfter = (before: ReadonlySet<string>): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const { word, previous, hasHyphen } of all) {
      if (before.has(previous) && !hasHyphen) {
        counts.set(word, (counts.get(word) ?? 0) + 1);
      }
    }
    return counts;
  };
  const withArticle = countAfter(germanBefore.thing);
  const withoutArticle = countAfter(germanBefore.name);
  const things = new Set(
    [...withArticle]
      .filter(([word, count]) => count >= event.thingArticles * (count + (withoutArticle.get(word) ?? 0)))
      .map(([word]) => word),
  );
  const follows = (word: Written, before: ReadonlySet<string>): boolean =>
    mayBeName(word) && before.has(word.previous) && (word.previous === "im" || !things.has(word.word));
  const places = new Set(all.filter((word) => follows(word, germanBefore.name)).map(({ word }) => word));
  return headlines.map((words) => {
    const names = words.filter(
      (word) => follows(word, germanBefore.name) || (word.opens && mayBeName(word) && places.has(word.word)),
    );
    return names.length > 0 ? names : words.filter((word) => follows(word, germanBefore.nameOrCause));
  });
}

/**
 * The names in each headline, told by how the day's own stories write each word: "Zwolle" always has a capital, and
 * "brand" only at the start. So it needs no list of names. A script without capitals has none.
 */
export function namesInHeadlines(
  stories: readonly { title: string; summary: string }[],
  language: string,
  keyOf: (word: string) => string,
): Set<string>[] {
  const headlines = stories.map(({ title }) => written(title, keyOf));
  const summaries = stories.map(({ summary }) => written(summary, keyOf));
  const mayBeName = ({ key, hasCapital }: Written): boolean => hasCapital && key.length >= event.minLetters;
  if (language === "de") {
    return germanNames(headlines, summaries, mayBeName).map((names) => new Set(names.map(({ key }) => key)));
  }
  const uses = new Map<string, { all: number; capitals: number }>();
  summaries.forEach((summary, index) => {
    const headline = headlines[index] as Written[];
    for (const word of [...(hasAllCapitals(headline) ? [] : headline), ...summary]) {
      if (!word.isFirst) {
        const { all, capitals } = uses.get(word.key) ?? { all: 0, capitals: 0 };
        uses.set(word.key, { all: all + 1, capitals: capitals + Number(word.hasCapital) });
      }
    }
  });
  const isName = (word: Written): boolean => {
    const use = uses.get(word.key);
    const isWrittenAsName = use === undefined ? word.opens : use.capitals >= event.nameCapitals * use.all;
    return mayBeName(word) && (word.hasEnding || isWrittenAsName);
  };
  return headlines.map((words) => new Set(words.filter(isName).map(({ key }) => key)));
}

/**
 * Whether two headlines name different places or people, so that they tell two events however alike they are: "Fire in
 * Tilburg", "Fire in Rotterdam". One name of either that the other story has too is enough to doubt that, but not in
 * German, where it may be a thing: "in Kassel nach Explosion in Wohnhaus", "in Essen nach Explosion in Wohnhaus".
 */
export function nameOthers(a: Named, b: Named, language: string): boolean {
  const namesOther = (one: Named, other: Named): boolean => {
    const missing = [...one.names].filter((name) => !other.words.has(name));
    return missing.length > 0 && (language === "de" || missing.length === one.names.size);
  };
  return namesOther(a, b) && namesOther(b, a);
}
