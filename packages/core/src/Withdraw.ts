import type { EditionBundle } from "./Bundle.ts";
import type { EditionItem } from "./Domain.ts";
import type { StoryPool } from "./Pool.ts";

function withoutNames(sources: Record<string, string>, withdrawn: ReadonlySet<string>): Record<string, string> {
  return Object.fromEntries(Object.entries(sources).filter(([id]) => !withdrawn.has(id)));
}

/** A printed Edition without the stories, names and rules of withdrawn sources (spec 015, item 5). */
export function editionWithout(bundle: EditionBundle, withdrawn: ReadonlySet<string>): EditionBundle {
  const { edition, paper } = bundle;
  const kept = (items: EditionItem[]): EditionItem[] => items.filter((item) => !withdrawn.has(item.article.sourceId));
  const frontPage = kept(edition.frontPage).map((item, index) => ({
    ...item,
    reasons: item.reasons.map((reason) => (reason.kind === "front_page" ? { ...reason, rank: index + 1 } : reason)),
  }));
  const sections = edition.sections.map((section) => ({ ...section, items: kept(section.items) }));
  return {
    ...bundle,
    paper: {
      ...paper,
      rules: paper.rules && {
        sections: paper.rules.sections.map((section) => ({
          ...section,
          sourceIds: section.sourceIds.filter((sourceId) => !withdrawn.has(sourceId)),
        })),
        sources: paper.rules.sources.filter((source) => !withdrawn.has(source.sourceId)),
      },
    },
    sources: withoutNames(bundle.sources, withdrawn),
    edition: {
      ...edition,
      frontPage,
      sections,
      storyCount: sections.reduce((total, section) => total + section.items.length, frontPage.length),
    },
  };
}

/** A story pool without the articles and names of withdrawn sources, and without a Story only they covered. */
export function poolWithout(pool: StoryPool, withdrawn: ReadonlySet<string>): StoryPool {
  return {
    ...pool,
    sources: withoutNames(pool.sources, withdrawn),
    stories: pool.stories
      .map((story) => ({ ...story, articles: story.articles.filter((article) => !withdrawn.has(article.sourceId)) }))
      .filter((story) => story.articles.length > 0),
  };
}
