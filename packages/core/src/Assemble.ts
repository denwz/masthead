import { wordsOf } from "./ArticleText.ts";
import { itemsOf } from "./Bundle.ts";
import { cappedSiteOf } from "./CappedSites.ts";
import { constants } from "./Constants.ts";
import { nextDelivery } from "./Delivery.ts";
import type { Article, Edition, EditionItem, Paper, PaperSource, Reason, Section, Story } from "./Domain.ts";
import { trustTiers } from "./Domain.ts";
import { copiesOf, distinctArticles } from "./Duplicates.ts";
import { generalFeeds } from "./GeneralFeeds.ts";
import { compareText } from "./Order.ts";
import { ownPaperId } from "./OwnPaper.ts";
import { isSamePublisher, onePerPublisher, publishersIn } from "./Publishers.ts";
import { mutedIn } from "./Rules.ts";
import { type StoryFactors, scoreStory } from "./Scoring.ts";
import { printedCopiesOf, suggestedIn } from "./SuggestedSites.ts";
import { holdsPhrase, isUsableStandfirst, phraseWords } from "./Text.ts";

type SectionReason = Extract<Reason, { kind: "section" }>;

/** A Story that can go in this Edition, seen through the Paper's own sources. */
type Candidate = {
  key: string;
  /** False for an older Story, which only fills a place no new one takes. */
  isNew: boolean;
  /** One copy of each of the Paper's articles about the Story, in the order they would be shown. */
  shownOrder: Article[];
  section: Section;
  score: number;
  newestPublishedAt: number;
  /** One article from each publisher that has the event, now or in the last day; none without a site we suggested. */
  publishers: Article[];
  reasons: Reason[];
};

type Placed = { candidate: Candidate; article: Article; extra: Reason[] };

/** New before older, then the highest score, the newest article and the Story key, so the order is total. */
function ranked(a: Candidate, b: Candidate): number {
  return (
    Number(b.isNew) - Number(a.isNew) ||
    b.score - a.score ||
    b.newestPublishedAt - a.newestPublishedAt ||
    compareText(a.key, b.key)
  );
}

/**
 * The event with news that most publishers have, when two or more do (spec 022, item 7); between equals, the first by
 * rank.
 */
function mainStory(inRank: readonly Candidate[], dayStart: number): Candidate | undefined {
  const withNews = inRank.filter(({ isNew, newestPublishedAt }) => isNew && newestPublishedAt >= dayStart);
  const most = Math.max(2, ...withNews.map(({ publishers }) => publishers.length));
  return withNews.find(({ publishers }) => publishers.length === most);
}

/**
 * The Front Page's Stories in order: the main story, if the Paper has one, then new before older, and from as many
 * publishers and Sections as there are. In the reader's own Paper, places still empty after that go to more Stories
 * from a publisher already there.
 */
function chooseFrontPage(
  placed: readonly Placed[],
  isOwnPaper: boolean,
  main: Candidate | undefined,
  publishers: ReadonlyMap<string, string>,
): Placed[] {
  const { share, min, max, varied, most } = constants.frontPage;
  const size = Math.min(max, Math.max(min, Math.round(placed.length * share)));
  const byRank = (a: Placed, b: Placed): number =>
    Number(b.candidate === main) - Number(a.candidate === main) || ranked(a.candidate, b.candidate);
  const moreFromSections = { perSection: most.perSection, perPublisher: varied.perPublisher };
  const chosen = new Set<Placed>();
  const take = (entries: readonly Placed[], mayTake: (entry: Placed) => boolean): void => {
    for (const entry of entries) {
      if (chosen.size < size && !chosen.has(entry) && mayTake(entry)) {
        chosen.add(entry);
      }
    }
  };
  const countLike = (isLike: (item: Placed) => boolean): number => [...chosen].filter(isLike).length;
  const inSection = (entry: Placed): number => countLike((item) => item.candidate.section === entry.candidate.section);
  for (const isNew of [true, false]) {
    const inOrder = placed.filter((entry) => entry.candidate.isNew === isNew).sort(byRank);
    for (const { perSection, perPublisher } of [varied, moreFromSections, most]) {
      take(
        inOrder,
        (entry) =>
          inSection(entry) < perSection &&
          countLike((item) => isSamePublisher(item.article, entry.article, publishers)) < perPublisher,
      );
    }
  }
  if (isOwnPaper) {
    take(
      [...placed].sort(byRank),
      (entry) =>
        inSection(entry) < most.perSection &&
        countLike((item) => item.article.sourceId === entry.article.sourceId) < most.perSource,
    );
  }
  return [...chosen].sort(byRank);
}

/**
 * Builds one Edition of a Paper from the catalogue's Stories (docs/specs/003-edition-assembly.md). Only
 * the Paper's settings, the articles and the cutoff are read, and the same inputs give a deep-equal Edition
 * whatever order the Stories and their articles come in. Places that Stories new since the previous Edition
 * leave go to older ones that neither it nor `earlierEditions` printed (spec 015).
 */
export function assembleEdition(
  paper: Paper,
  stories: readonly Story[],
  previousEdition: Edition | null,
  cutoff: number,
  earlierEditions: readonly Edition[] = [],
): Edition {
  const muted = mutedIn(paper.rules);
  const excluded = paper.rules.flatMap((rule) => (rule.kind === "exclude_keyword" ? [phraseWords(rule.keyword)] : []));
  const sectionKeywords = paper.rules.flatMap((rule) =>
    rule.kind === "section_keyword" ? [{ ...rule, words: phraseWords(rule.keyword) }] : [],
  );
  const sources = new Map(
    paper.sources.filter((source) => !muted.has(source.sourceId)).map((source) => [source.sourceId, source]),
  );
  const suggested = suggestedIn(paper);
  const isSuggested = (article: Article): boolean => suggested.has(article.sourceId);
  const hasSuggested = suggested.size > 0;
  const publishers = publishersIn(paper.sources);
  const sourceOf = (article: Article): PaperSource => sources.get(article.sourceId) as PaperSource;
  const trustOf = (sourceId: string): PaperSource["trust"] => (sources.get(sourceId) as PaperSource).trust;
  const windowStart = previousEdition?.cutoff ?? cutoff - constants.firstEditionLookbackMs;
  const fillStart = cutoff - constants.fillLookbackMs;
  const dayStart = cutoff - constants.mainStoryMaxAgeMs;
  const printed = [...(previousEdition === null ? [] : [previousEdition]), ...earlierEditions].flatMap(itemsOf);
  const printedKeys = new Set(printed.map((item) => item.storyKey));
  const wasPrinted = (hasSuggested ? printedCopiesOf : copiesOf)(printed.map((item) => item.article));

  const feeds =
    (section: Section) =>
    (article: Article): boolean =>
      sourceOf(article).sectionId === section.id;
  /**
   * The article shown: highest trust, then from a feed of the Story's Section, then a usable standfirst, then an
   * image, then the earliest.
   */
  const shownFirst =
    (section: Section) =>
    (a: Article, b: Article): number =>
      trustTiers.indexOf(trustOf(a.sourceId)) - trustTiers.indexOf(trustOf(b.sourceId)) ||
      Number(feeds(section)(b)) - Number(feeds(section)(a)) ||
      Number(isUsableStandfirst(b)) - Number(isUsableStandfirst(a)) ||
      Number(b.imageUrl !== null) - Number(a.imageUrl !== null) ||
      a.publishedAt - b.publishedAt ||
      compareText(a.id, b.id);
  /** A feed's own date, but never later than when the article was first seen, so a future date earns nothing. */
  const datedAt = (article: Article): number => Math.min(article.publishedAt, article.firstSeenAt);
  /** All that came after the Edition's hour, in a paper printed late, counts as seen at the hour: there its own date tells. */
  const newestFirst = (a: Article, b: Article): number =>
    datedAt(b) - datedAt(a) || b.publishedAt - a.publishedAt || compareText(a.id, b.id);

  const wordFor = (section: Section, articles: readonly Article[]) =>
    sectionKeywords.find(
      (rule) => rule.sectionId === section.id && articles.some((article) => holdsPhrase(wordsOf(article), rule.words)),
    );
  const fedBy = (articles: readonly Article[]): Section | undefined =>
    paper.sections.find((section) => articles.some(feeds(section)));
  /** The closest match (spec 015): a word the reader chose, then a feed about one subject, then a general feed. */
  const sectionFor = (articles: readonly Article[]): Section | undefined =>
    paper.sections.find((section) => wordFor(section, articles) !== undefined) ??
    fedBy(articles.filter((article) => !generalFeeds.has(article.sourceId))) ??
    fedBy(articles);
  const sectionReason = (section: Section, articles: readonly Article[]): SectionReason => {
    const feeding = articles.find(feeds(section));
    return feeding === undefined
      ? {
          kind: "section",
          sectionId: section.id,
          via: "keyword",
          keyword: (wordFor(section, articles) as { keyword: string }).keyword,
        }
      : { kind: "section", sectionId: section.id, via: "source", sourceId: feeding.sourceId };
  };

  const mayPrint = (article: Article): boolean =>
    sources.has(article.sourceId) &&
    article.firstSeenAt <= cutoff &&
    !excluded.some((words) => holdsPhrase(wordsOf(article), words));

  const candidates = stories.flatMap((story): Candidate[] => {
    const own = story.articles.filter(mayPrint);
    const isNew = own.some((article) => article.firstSeenAt > windowStart && !wasPrinted(article));
    const canFill = (): boolean =>
      own.some((article) => article.firstSeenAt > fillStart) && !printedKeys.has(story.key) && !own.some(wasPrinted);
    if (!isNew && !canFill()) {
      return [];
    }
    const section = sectionFor(own);
    if (section === undefined) {
      return [];
    }
    const articles = distinctArticles(own, trustOf, feeds(section)).sort(shownFirst(section));
    const reason = sectionReason(section, [...articles, ...own]);
    const best = articles[0] as Article;
    const factors: StoryFactors = {
      via: reason.via,
      trust: sourceOf(best).trust,
      newestPublishedAt: Math.max(...articles.map(datedAt)),
      sources: new Set(articles.map((article) => article.sourceId)).size,
    };
    return [
      {
        key: story.key,
        isNew,
        shownOrder: articles,
        section,
        score: scoreStory(factors, cutoff),
        newestPublishedAt: factors.newestPublishedAt,
        publishers: hasSuggested
          ? onePerPublisher(
              [...own, ...(story.event ?? []).filter((one) => mayPrint(one) && datedAt(one) >= dayStart)],
              publishers,
            )
          : [],
        reasons: [
          reason,
          { kind: "trust", sourceId: best.sourceId, tier: factors.trust },
          { kind: "coverage", sources: factors.sources },
          { kind: "recency", newestPublishedAt: factors.newestPublishedAt },
          ...(isNew ? [] : [{ kind: "filled" } as const]),
        ],
      },
    ];
  });

  const placed = new Map<string, Placed[]>(paper.sections.map((section) => [section.id, []]));
  /** Gives a Story one of its Section's places, shown from its first source that may have another. */
  const place = (candidate: Candidate, mayHaveAnother: (article: Article, items: Placed[]) => boolean): boolean => {
    const items = placed.get(candidate.section.id) as Placed[];
    const article =
      items.length < candidate.section.budget
        ? candidate.shownOrder.find((option) => mayHaveAnother(option, items))
        : undefined;
    if (article === undefined) {
      return false;
    }
    const first = candidate.shownOrder[0] as Article;
    // Passed over for the places of another feed of its publisher, a source has fewer than the reason would say.
    const isAtCap =
      items.filter((item) => item.article.sourceId === first.sourceId).length >= constants.storiesPerSourcePerSection;
    const extra: Reason[] = article !== first && isAtCap ? [{ kind: "source_cap", sourceId: first.sourceId }] : [];
    items.push({ candidate, article, extra });
    return true;
  };
  const isAdded = (article: Article): boolean => sources.get(article.sourceId)?.feed !== undefined;
  /**
   * Whether a placed story takes one of an article's places: a capped publisher's added feeds count with its others.
   * For a site we suggested all its publisher's stories count, but it takes no place from a feed the reader typed in.
   */
  const takesPlaceOf = (item: Article, article: Article): boolean => {
    if (item.sourceId === article.sourceId) {
      return true;
    }
    if (isSuggested(article) && isSamePublisher(item, article, publishers)) {
      return true;
    }
    const site = isAdded(item) || isAdded(article) ? cappedSiteOf(article.canonicalUrl) : undefined;
    return site !== undefined && site === cappedSiteOf(item.canonicalUrl);
  };
  const leftOver: Candidate[] = [];
  const inRank = candidates.sort(ranked);
  const mostHave = hasSuggested ? mainStory(inRank, dayStart) : undefined;
  const main = mostHave && { ...mostHave, shownOrder: [...mostHave.shownOrder].sort(newestFirst) };
  for (const candidate of main === undefined ? inRank : [main, ...inRank.filter((other) => other !== mostHave)]) {
    const isPlaced = place(
      candidate,
      (article, items) =>
        items.filter((item) => takesPlaceOf(item.article, article)).length < constants.storiesPerSourcePerSection,
    );
    if (!isPlaced) {
      leftOver.push(candidate);
    }
  }
  // Places still empty go to more stories from the feeds the reader added, but no capped publisher's (spec 017, item 4)
  // and none from a site we suggested (spec 022, item 5).
  for (const candidate of leftOver) {
    place(
      candidate,
      (article) => isAdded(article) && !isSuggested(article) && cappedSiteOf(article.canonicalUrl) === undefined,
    );
  }

  const frontPage = chooseFrontPage([...placed.values()].flat(), paper.id === ownPaperId, main, publishers);

  /** Who else has the event, seen from the article that is shown. */
  const eventReason = ({ article, candidate }: Placed): Reason[] =>
    candidate.publishers.length > 1
      ? [
          {
            kind: "event",
            alsoIn: onePerPublisher([article, ...candidate.publishers], publishers)
              .slice(1)
              .map((other) => other.sourceId),
            ...(candidate === main ? { leads: true } : {}),
          },
        ]
      : [];
  const itemOf = (entry: Placed, extra: Reason[]): EditionItem => ({
    storyKey: entry.candidate.key,
    article: entry.article,
    score: entry.candidate.score,
    reasons: [...entry.candidate.reasons, ...eventReason(entry), ...entry.extra, ...extra],
  });
  const onFrontPage = new Set(frontPage);
  const front = frontPage.map((entry, index) => itemOf(entry, [{ kind: "front_page", rank: index + 1 }]));
  const sections = paper.sections.map((section) => ({
    sectionId: section.id,
    items: (placed.get(section.id) as Placed[])
      .filter((entry) => !onFrontPage.has(entry))
      .sort((a, b) => ranked(a.candidate, b.candidate))
      .map((entry) => itemOf(entry, [])),
  }));

  return {
    paperId: paper.id,
    windowStart,
    cutoff,
    frontPage: front,
    sections,
    storyCount: front.length + sections.reduce((total, section) => total + section.items.length, 0),
    nextDelivery: nextDelivery(paper, cutoff),
  };
}
