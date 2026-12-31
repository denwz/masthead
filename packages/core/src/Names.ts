import { constants } from "./Constants.ts";
import { tokens } from "./Text.ts";

/** A word as it is written, with the ending that Turkish parts from a name: "Konya'da". */
const writtenWord = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['’](\p{L}{2,}))?/gu;
const capital = /^\p{Lu}/u;
/** Marks after which any word may have a capital. */
const startsAnew = /[^\s,]/u;
/** German gives every noun a capital, so there a name is what follows one of these: "in Essen", "bei Kassel". */
const germanBeforePlace = new Set(["in", "im", "bei", "aus", "nach", "nahe"]);

const { event } = constants;

/**
 * A headline that opens with one word and a colon: a place, as in "Kassel: Radfahrer stirbt", or a subject, as in
 * "Parteispenden: ...". In German only a word that follows "in" or "bei" in another text counts as a place.
 */
const opening = /^\s*[\p{L}\p{M}-]+:\s/u;

type Written = { key: string; hasCapital: boolean; isFirst: boolean; hasEnding: boolean; previous: string };

/** What joining compares of a story: the names in its headline, and all its words. */
export type Named = { names: ReadonlySet<string>; words: ReadonlySet<string> };

function written(text: string, keyOf: (word: string) => string): Written[] {
  let end = 0;
  let previous = "";
  return [...text.matchAll(writtenWord)].map((match) => {
    const [whole, ending] = match;
    const word = ending === undefined ? whole : whole.slice(0, -ending.length - 1);
    const found = {
      key: keyOf(tokens(word).join("")),
      hasCapital: capital.test(word),
      isFirst: end === 0 || startsAnew.test(text.slice(end, match.index)),
      hasEnding: ending !== undefined,
      previous,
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
  const namesOf = (isName: (word: Written, opensHeadline: boolean) => boolean): Set<string>[] =>
    headlines.map((words, index) => {
      const opens = opening.test((stories[index] as { title: string }).title);
      const names = words.filter(
        (word, place) => word.hasCapital && word.key.length >= event.minLetters && isName(word, opens && place === 0),
      );
      return new Set(names.map(({ key }) => key));
    });
  if (language === "de") {
    const isPlace = ({ hasCapital, previous }: Written): boolean => hasCapital && germanBeforePlace.has(previous);
    const places = new Set(
      [...headlines, ...summaries].flatMap((words) => words.filter(isPlace).map(({ key }) => key)),
    );
    return namesOf((word, opensHeadline) => isPlace(word) || (opensHeadline && places.has(word.key)));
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
  return namesOf(({ key, hasEnding }, opensHeadline) => {
    const use = uses.get(key);
    return hasEnding || (use === undefined ? opensHeadline : use.capitals >= event.nameCapitals * use.all);
  });
}

/**
 * Whether two headlines name different places or people, so that they tell two events however alike they are: "Fire in
 * Tilburg", "Fire in Rotterdam". One shared name is enough to doubt that, except in German, where the names found
 * may be ordinary nouns.
 */
export function nameOthers(a: Named, b: Named, language: string): boolean {
  const missing = (one: Named, other: Named): number => [...one.names].filter((name) => !other.words.has(name)).length;
  const [ofA, ofB] = [missing(a, b), missing(b, a)];
  return ofA > 0 && ofB > 0 && (language === "de" || (ofA === a.names.size && ofB === b.names.size));
}
