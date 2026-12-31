import { constants } from "./Constants.ts";
import { tokens } from "./Text.ts";

/** A word as it is written, with the ending that Turkish parts from a name: "Konya'da". */
const writtenWord = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['’](\p{L}{2,}))?/gu;
const capital = /^\p{Lu}/u;
/** Marks after which any word may have a capital. */
const startsAnew = /[^\s,]/u;
/**
 * German gives every noun a capital, so there only places are told: by what follows one of these, "in Essen", "bei
 * Kassel". Of several the last counts, as in "Zwei Tote nach Unfall in Kassel".
 */
const germanBeforePlace = new Set(["in", "im", "bei", "aus", "nach", "nahe"]);

const { event } = constants;

type Written = {
  key: string;
  hasCapital: boolean;
  isFirst: boolean;
  /** The first word, with a colon after it: a place, as in "Kassel: Radfahrer stirbt", or a subject. */
  opens: boolean;
  hasEnding: boolean;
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
      hasCapital: capital.test(word),
      isFirst: end === 0 || startsAnew.test(between),
      opens: end === 0 && text[match.index + whole.length] === ":",
      hasEnding: ending !== undefined,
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
    const isPlace = (word: Written): boolean => mayBeName(word) && germanBeforePlace.has(word.previous);
    const places = new Set(
      [...headlines, ...summaries].flatMap((words) => words.filter(isPlace).map(({ key }) => key)),
    );
    return headlines.map((words) => {
      const [first] = words;
      const place = first?.opens && places.has(first.key) ? first : words.findLast(isPlace);
      return new Set(place === undefined ? [] : [place.key]);
    });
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
 * Tilburg", "Fire in Rotterdam". One name of either that the other story has too is enough to doubt that.
 */
export function nameOthers(a: Named, b: Named): boolean {
  const namesOther = (one: Named, other: Named): boolean =>
    one.names.size > 0 && ![...one.names].some((name) => other.words.has(name));
  return namesOther(a, b) && namesOther(b, a);
}
