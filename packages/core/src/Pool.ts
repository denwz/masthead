import { assembleEdition } from "./Assemble.ts";
import { type EditionBundle, parseArticle, parseTextsPath, toEditionBundle } from "./Bundle.ts";
import type { Edition, Paper, Story } from "./Domain.ts";
import { checked, fail, listAt, number, objectAt, text, textAt } from "./Parse.ts";
import { type PrintedFeeds, withFeedArticles } from "./ReaderFeeds.ts";
import { indexStoriesBySource, storiesForPaper } from "./StoryIndex.ts";

export const storyPoolVersion = 1;

/**
 * Every Story clustered from the catalogue's active sources for one day's Editions, with each source's name
 * (spec 009, item 4). The phone prints the reader's own Paper from it, so their rules never leave the phone.
 */
/** The paper id the story pool is published and recorded under (docs/specs/010-your-morning.md, item 2). */
export const poolPaperId = "pool";

export type StoryPool = {
  version: typeof storyPoolVersion;
  /** The day's date where Starter Papers are read, "YYYY-MM-DD". */
  date: string;
  /** The same cutoff as that day's Starter Paper Editions. */
  cutoff: number;
  sources: Record<string, string>;
  stories: Story[];
  /** Where the full texts of its articles are in storage (spec 014); null when it has none. */
  textsPath: string | null;
  /** Sites that asked us to stop: the phone doesn't ask them for a feed (spec 017, item 10). */
  declinedSites: readonly string[];
};

export type ParsedStoryPool = { ok: true; pool: StoryPool } | { ok: false; reason: string };

/**
 * The reader's Paper printed from the pool, exactly as the server prints a Paper from the same articles.
 * A source the pool no longer names (it left the catalogue) is left out instead of failing. The window
 * starts where the reader's last Edition ended, so nothing it printed is printed again. The Editions before that
 * one are only read to keep their stories from filling a place (spec 015). `feeds` holds what the phone fetched from
 * the sources the reader added (spec 017).
 */
export function printOwnEdition(
  paper: Paper,
  pool: StoryPool,
  previous: Edition | null,
  earlier: readonly Edition[] = [],
  feeds: PrintedFeeds = { articles: [], missing: {} },
): EditionBundle {
  const added = paper.sources.flatMap(({ sourceId, feed }) => (feed === undefined ? [] : [[sourceId, feed.name]]));
  const names: Record<string, string> = { ...pool.sources, ...Object.fromEntries(added) };
  const printable: Paper = { ...paper, sources: paper.sources.filter((source) => source.sourceId in names) };
  const stories = storiesForPaper(indexStoriesBySource(withFeedArticles(pool.stories, feeds.articles)), printable);
  const edition = assembleEdition(
    printable,
    stories,
    previous !== null && previous.paperId === paper.id ? previous : null,
    pool.cutoff,
    earlier,
  );
  return { ...toEditionBundle(printable, edition, names, feeds.missing), textsPath: pool.textsPath };
}

function parseStory(value: unknown, path: string): Story {
  const fields = objectAt(value, path);
  const articles = listAt(fields.articles, `${path}.articles`);
  if (articles.length === 0) {
    fail(`${path}.articles`, "is empty");
  }
  return {
    key: text(fields, "key", path),
    articles: articles.map((entry, index) => parseArticle(entry, `${path}.articles[${index}]`)),
  };
}

/** Reads a story pool; anything that does not fit is refused with the reason. */
export function parseStoryPool(json: unknown): ParsedStoryPool {
  const result = checked((): StoryPool => {
    const path = "pool";
    const fields = objectAt(json, path);
    if (fields.version !== storyPoolVersion) {
      fail(`${path}.version`, `is not ${storyPoolVersion}`);
    }
    const sources = Object.fromEntries(
      Object.entries(objectAt(fields.sources, `${path}.sources`)).map(([id, name]) => [
        id,
        textAt(name, `${path}.sources.${id}`),
      ]),
    );
    return {
      version: storyPoolVersion,
      date: text(fields, "date", path),
      cutoff: number(fields, "cutoff", path),
      sources,
      stories: listAt(fields.stories, `${path}.stories`).map((entry, index) =>
        parseStory(entry, `${path}.stories[${index}]`),
      ),
      textsPath: parseTextsPath(fields, path),
      // Pools published before spec 017 have no list.
      declinedSites:
        fields.declinedSites === undefined
          ? []
          : listAt(fields.declinedSites, `${path}.declinedSites`).map((site, index) =>
              textAt(site, `${path}.declinedSites[${index}]`),
            ),
    };
  });
  return result.ok ? { ok: true, pool: result.value } : result;
}
