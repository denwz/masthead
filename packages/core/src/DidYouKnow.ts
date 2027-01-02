/** A short fact at the end of the paper, with the page it was written from (docs/specs/023-the-back-page.md). */
export type Fact = {
  title: string;
  text: string;
  source: { name: string; url: string };
  /** The day of the year it belongs to, "MM-DD". */
  day?: string;
};

const dayMs = 24 * 60 * 60 * 1000;

/**
 * The fact of a paper's date "YYYY-MM-DD": the one that belongs to that day, or else the next in turn. The date alone
 * decides, so a paper keeps its fact, and none comes back before all the others had their turn.
 */
export function factOn(date: string, facts: readonly Fact[]): Fact | null {
  const ofTheDay = facts.find(({ day }) => day === date.slice(5));
  if (ofTheDay !== undefined) {
    return ofTheDay;
  }
  const inTurn = facts.filter(({ day }) => day === undefined);
  return inTurn[(Date.parse(`${date}T00:00:00Z`) / dayMs) % inTurn.length] ?? null;
}
