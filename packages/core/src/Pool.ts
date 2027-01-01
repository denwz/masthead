import { wordsOf } from "./ArticleText.ts";
import { assembleEdition } from "./Assemble.ts";
import { type EditionBundle, itemsOf, parseArticle, parseTextsPath, toEditionBundle } from "./Bundle.ts";
import { constants } from "./Constants.ts";
import { isDeclined, noWholeStories } from "./DeclinedSites.ts";
import type { Article, Edition, Paper, Story } from "./Domain.ts";
import { joinEvents } from "./Events.ts";
import { checked, fail, listAt, nullableText, number, objectAt, sitesAt, text, textAt } from "./Parse.ts";
import { publishersIn } from "./Publishers.ts";
import { isReaderFeed, type PrintedFeeds, withFeedArticles } from "./ReaderFeeds.ts";
import { mutedIn } from "./Rules.ts";
import { indexStoriesBySource, storiesForPaper } from "./StoryIndex.ts";
import { suggestedIn, withArticles, withShortSummary } from "./SuggestedSites.ts";
import { holdsPhrase, phraseWords } from "./Text.ts";

export const storyPoolVersion = 1;
/** The language of every source in the catalogue. */
const poolLanguage = "en";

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
  /** Publishers whose stories open on their own site (spec 024, item 4). */
  noWholeStories: readonly string[];
  /** Feeds whose pictures the paper leaves out (spec 022, item 6). */
  sitesWithoutPictures: readonly string[];
  /** Names what the lists of suggested sites hold, so the phone fetches them again only when that changed; null when unknown. */
  siteLists: string | null;
};

export type ParsedStoryPool = { ok: true; pool: StoryPool } | { ok: false; reason: string };

/**
 * What a Paper with a site we suggested prints from: one Story for each event (spec 022, item 7), made only of what
 * the reader's rules let in.
 */
function eventsFor(paper: Paper, stories: readonly Story[], newAfter: number, printed: readonly Article[]): Story[] {
  const muted = mutedIn(paper.rules);
  const leftOut = paper.rules.flatMap((rule) => (rule.kind === "exclude_keyword" ? [phraseWords(rule.keyword)] : []));
  const feeds = new Map(paper.sources.map(({ sourceId, feed }) => [sourceId, feed]));
  const mayPrint = (article: Article): boolean =>
    feeds.has(article.sourceId) &&
    !muted.has(article.sourceId) &&
    !leftOut.some((words) => holdsPhrase(wordsOf(article), words));
  const languageOf = ({ sourceId }: Article): string | null =>
    isReaderFeed(sourceId) ? (feeds.get(sourceId)?.language ?? null) : poolLanguage;
  const printable = stories
    .map((story) => ({ ...story, articles: story.articles.filter(mayPrint) }))
    .filter((story) => story.articles.length > 0);
  return joinEvents(printable, languageOf, newAfter, printed, publishersIn(paper.sources));
}

/** What the reader's feeds brought, without the pictures of a site whose pictures are switched off. */
function withAllowedPictures(
  articles: readonly Article[],
  { sources }: Paper,
  sitesWithoutPictures: readonly string[],
): readonly Article[] {
  const without = new Set(
    sources.filter(({ feed }) => feed && isDeclined(feed.url, sitesWithoutPictures)).map(({ sourceId }) => sourceId),
  );
  return articles.map((article) =>
    without.has(article.sourceId) ? { ...article, imageUrl: null, imageWidth: null } : article,
  );
}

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
  const brought = withAllowedPictures(feeds.articles, printable, pool.sitesWithoutPictures);
  const stories = storiesForPaper(indexStoriesBySource(withFeedArticles(pool.stories, brought)), printable);
  const last = previous !== null && previous.paperId === paper.id ? previous : null;
  const newAfter = last?.cutoff ?? pool.cutoff - constants.firstEditionLookbackMs;
  const suggested = suggestedIn(printable);
  const printed = [...(last === null ? [] : [last]), ...earlier].flatMap(itemsOf).map((item) => item.article);
  const edition = assembleEdition(
    printable,
    suggested.size === 0 ? stories : eventsFor(printable, stories, newAfter, printed),
    last,
    pool.cutoff,
    earlier,
  );
  const shortened = withArticles(edition, (article) =>
    suggested.has(article.sourceId) ? withShortSummary(article) : article,
  );
  return {
    ...toEditionBundle(printable, shortened, names, feeds.missing),
    textsPath: pool.textsPath,
    noWholeStories: pool.noWholeStories,
  };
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
      declinedSites: sitesAt(fields, "declinedSites", path, []),
      noWholeStories: sitesAt(fields, "noWholeStories", path, noWholeStories),
      // Pools published before spec 022 have neither.
      sitesWithoutPictures: sitesAt(fields, "sitesWithoutPictures", path, []),
      siteLists: fields.siteLists === undefined ? null : nullableText(fields, "siteLists", path),
    };
  });
  return result.ok ? { ok: true, pool: result.value } : result;
}
