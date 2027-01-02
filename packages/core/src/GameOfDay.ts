const dayMs = 24 * 60 * 60 * 1000;

/** The game of a paper's date "YYYY-MM-DD": one a day from the first date on, and again from the start after the last. */
export function gameOfDay<T>(date: string, stock: readonly T[], first: string): T {
  const day = (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / dayMs;
  return stock.at(day % stock.length) as T;
}
