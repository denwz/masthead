import type { Paper, Story } from "./Domain.ts";

/** Every Story under each source that covered it, so a Paper's Stories can be found without a scan. */
export function indexStoriesBySource(stories: readonly Story[]): Map<string, Story[]> {
  const index = new Map<string, Story[]>();
  for (const story of stories) {
    for (const sourceId of new Set(story.articles.map((article) => article.sourceId))) {
      const listed = index.get(sourceId);
      if (listed === undefined) {
        index.set(sourceId, [story]);
      } else {
        listed.push(story);
      }
    }
  }
  return index;
}

/** The Stories at least one of the Paper's sources covered, each once. */
export function storiesForPaper(index: ReadonlyMap<string, readonly Story[]>, paper: Pick<Paper, "sources">): Story[] {
  const found = new Set<Story>();
  for (const source of paper.sources) {
    for (const story of index.get(source.sourceId) ?? []) {
      found.add(story);
    }
  }
  return [...found];
}
