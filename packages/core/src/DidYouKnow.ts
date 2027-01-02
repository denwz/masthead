/** A short fact at the end of the paper, with the page it was written from (docs/specs/023-the-back-page.md). */
export type Fact = {
  /** Stays the same when the words are corrected: the phone remembers it by this, and a withdrawal names it. */
  id: string;
  title: string;
  text: string;
  source: { name: string; url: string };
  /** The day of the year it belongs to, "MM-DD". */
  day?: string;
  /** The id of the Section it is for, such as "space". Without one it is for everybody. */
  subject?: string;
};

/** The facts this phone printed: the date "YYYY-MM-DD" of the last paper with it, by the fact's id. */
export type PrintedFacts = Readonly<Record<string, string>>;

/**
 * Facts that turned out to be wrong, by id. The list travels with every paper, so a phone with an older app drops them
 * too.
 */
export const withdrawnFacts: readonly string[] = [];

type FactReader = {
  /** The ids of the Sections in the paper. */
  subjects: readonly string[];
  printed: PrintedFacts;
  /** The id of the fact that this paper already has; null before it was printed with one. */
  kept: string | null;
  withdrawn: readonly string[];
};

/** The first of the ones with the earliest date. Never printed is earlier than any date. */
function longestAgo<T>(all: readonly T[], dateOf: (one: T) => string): T | null {
  return all.reduce<T | null>((found, one) => (found === null || dateOf(one) < dateOf(found) ? one : found), null);
}

/**
 * The fact of a paper's date "YYYY-MM-DD": the one the paper already has, or the one that belongs to that day, or the one
 * that another paper on this phone has today, or else the next. A fact that was never printed goes before one that was,
 * and the reader's subjects and the facts for everybody take turns.
 */
export function factOn(
  date: string,
  facts: readonly Fact[],
  { subjects, printed, kept, withdrawn }: FactReader,
): Fact | null {
  const fitting = facts.filter(
    ({ id, subject }) => !withdrawn.includes(id) && (subject === undefined || subjects.includes(subject)),
  );
  const dateOf = ({ id }: Fact): string => printed[id] ?? "";
  const ofTheDay =
    fitting.find(({ id }) => id === kept) ??
    fitting.find(({ day }) => day === date.slice(5)) ??
    fitting.find((fact) => fact.day === undefined && dateOf(fact) === date);
  if (ofTheDay !== undefined) {
    return ofTheDay;
  }
  const inTurn = fitting.filter(({ day }) => day === undefined);
  const fresh = inTurn.filter((fact) => dateOf(fact) === "");
  if (fresh.length === 0) {
    return longestAgo(inTurn, dateOf);
  }
  const lastOf = (subject: string | undefined): string =>
    inTurn.reduce((last, fact) => (fact.subject === subject && dateOf(fact) > last ? dateOf(fact) : last), "");
  const nextOfEach = [...subjects, undefined].flatMap((kind) =>
    fresh.filter(({ subject }) => subject === kind).slice(0, 1),
  );
  return longestAgo(nextOfEach, ({ subject }) => lastOf(subject));
}
