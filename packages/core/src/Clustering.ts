import { articleText } from "./ArticleText.ts";
import { constants } from "./Constants.ts";
import type { Article, Story } from "./Domain.ts";
import { byFirstSeen, compareText } from "./Order.ts";
import { terms } from "./Text.ts";

type OpenStory = { key: string; articles: Article[]; sources: Set<string> };
/** A Story as clustering sees it: its first article's time and terms. */
type Leader = { story: OpenStory; publishedAt: number; termCount: number };

/**
 * The Story whose first article is most similar to this one, published within the window, if similar
 * enough. Words only join articles from different sources: one source's articles that share a template,
 * such as travel advice for two countries, are different Stories.
 */
function closestStory(article: Article, own: ReadonlySet<string>, index: Map<string, Leader[]>): OpenStory | null {
  const shared = new Map<Leader, number>();
  for (const term of own) {
    for (const leader of index.get(term) ?? []) {
      const withinWindow = Math.abs(leader.publishedAt - article.publishedAt) <= constants.clusterWindowMs;
      if (withinWindow && !leader.story.sources.has(article.sourceId)) {
        shared.set(leader, (shared.get(leader) ?? 0) + 1);
      }
    }
  }
  let best: { story: OpenStory; similarity: number } | null = null;
  for (const [leader, count] of shared) {
    const similarity = count / (own.size + leader.termCount - count);
    const closer =
      best === null ||
      similarity > best.similarity ||
      (similarity === best.similarity && compareText(leader.story.key, best.story.key) < 0);
    if (similarity >= constants.clusterMinJaccard && closer) {
      best = { story: leader.story, similarity };
    }
  }
  return best?.story ?? null;
}

/**
 * Adds new articles to recent Stories (spec 003, item 3). An article joins the Story that already has its
 * canonical URL, or the Story from other sources whose first article is most similar to it and published
 * within the window; otherwise it starts a Story keyed by its own id. Comparing with the first article
 * only, not with every member, keeps one borderline article from chaining two events together: merging
 * two events is worse than missing a match.
 *
 * Articles are taken in arrival order, so a Story's key is its first article and stays the same as later
 * articles join. The result is the same whatever order the inputs come in: Stories in order of their
 * first article, each Story's articles in arrival order.
 */
export function clusterArticles(newArticles: readonly Article[], recentStories: readonly Story[]): Story[] {
  const stories: OpenStory[] = [];
  const index = new Map<string, Leader[]>();
  const storyByUrl = new Map<string, OpenStory>();
  const known = new Set<string>();

  const lead = (story: OpenStory, first: Article): void => {
    const own = terms(articleText(first));
    const leader = { story, publishedAt: first.publishedAt, termCount: own.size };
    for (const term of own) {
      const leaders = index.get(term);
      if (leaders === undefined) {
        index.set(term, [leader]);
      } else {
        leaders.push(leader);
      }
    }
  };
  const place = (article: Article, story: OpenStory): void => {
    story.sources.add(article.sourceId);
    storyByUrl.set(article.canonicalUrl, story);
    known.add(article.id);
  };

  for (const recent of recentStories) {
    const story = { key: recent.key, articles: [...recent.articles].sort(byFirstSeen), sources: new Set<string>() };
    stories.push(story);
    story.articles.forEach((article) => place(article, story));
    lead(story, story.articles[0] as Article);
  }

  for (const article of [...newArticles].sort(byFirstSeen)) {
    if (known.has(article.id)) {
      continue;
    }
    const joined = storyByUrl.get(article.canonicalUrl) ?? closestStory(article, terms(articleText(article)), index);
    if (joined === null) {
      const story = { key: article.id, articles: [article], sources: new Set<string>() };
      stories.push(story);
      lead(story, article);
      place(article, story);
    } else {
      joined.articles.push(article);
      place(article, joined);
    }
  }

  return stories
    .map((story) => ({ key: story.key, articles: story.articles.sort(byFirstSeen) }))
    .sort((a, b) => byFirstSeen(a.articles[0] as Article, b.articles[0] as Article));
}
