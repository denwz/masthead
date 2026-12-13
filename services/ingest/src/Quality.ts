import type { FetchOutcome } from "@masthead/db";

import type { StarterPaper } from "./Catalogue.ts";

/** Thresholds from docs/specs/002-seed-sources.md, "A usable source" and "A usable Starter Paper". */
export const thresholds = {
  excerptMinCharacters: 80,
  imageMinWidth: 600,
  fetchSuccessRate: 0.95,
  medianNewPerDay: 1,
  excerptShare: 0.8,
  imageShare: 0.5,
  paperUsableSources: 6,
  paperMedianStoriesPerDay: 25,
  paperImageShare: 0.5,
} as const;

/** The Starter Paper whose text-only sources (wire briefs) count if the paper as a whole has enough images. */
export const textOnlyAllowedIn: StarterPaper = "morning-brief";

export type ArticleFacts = {
  title: string;
  standfirst: string | null;
  excerptTruncated: boolean;
  byline: string | null;
  imageUrl: string | null;
  imageWidth: number | null;
  firstSeenAt: Date;
  publishedAt: Date;
  publishedAtEstimated: boolean;
};

export type FetchFacts = { outcome: FetchOutcome };

export type ImageVerdict = "usable" | "unusable" | "unknown";

export type SourceQuality = {
  articles: number;
  fetchSuccessRate: number | null;
  medianNewPerDay: number;
  medianDelayMinutes: number | null;
  excerptShare: number;
  bylineShare: number;
  imageShare: number;
  replacementCharacters: number;
  usable: boolean;
  /** Passes everything except the image share, so it counts only in the paper that allows text-only sources. */
  usableTextOnly: boolean;
  reasons: string[];
};

export type PaperQuality = {
  paper: StarterPaper;
  usableSources: string[];
  medianStoriesPerDay: number;
  imageShare: number;
  usable: boolean;
  reasons: string[];
};

export function isUsableExcerpt(article: ArticleFacts): boolean {
  const standfirst = article.standfirst;
  return (
    standfirst !== null &&
    standfirst.length >= thresholds.excerptMinCharacters &&
    standfirst.toLowerCase() !== article.title.toLowerCase() &&
    !article.excerptTruncated
  );
}

export function imageVerdict(article: ArticleFacts): ImageVerdict {
  if (article.imageUrl === null || !article.imageUrl.startsWith("https://")) {
    return "unusable";
  }
  if (article.imageWidth === null) {
    return "unknown";
  }
  return article.imageWidth >= thresholds.imageMinWidth ? "usable" : "unusable";
}

export function median(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 === 1 ? upper : ((sorted[middle - 1] ?? 0) + upper) / 2;
}

export function dayOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Articles first seen on each day of the window, days with none included. */
export function dailyCounts(dates: Date[], days: string[]): number[] {
  const counts = new Map(days.map((day) => [day, 0]));
  for (const date of dates) {
    const day = dayOf(date);
    const count = counts.get(day);
    if (count !== undefined) {
      counts.set(day, count + 1);
    }
  }
  return days.map((day) => counts.get(day) ?? 0);
}

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

/**
 * Share of a source's articles with a usable image. Widths the feed did not give are estimated from
 * the rate at which a sample of that source's images passed when their headers were read.
 */
export function usableImageShare(articles: ArticleFacts[], sampledPassRate: number | null): number {
  const verdicts = articles.map(imageVerdict);
  const usable = verdicts.filter((verdict) => verdict === "usable").length;
  const unknown = verdicts.filter((verdict) => verdict === "unknown").length;
  return share(usable + unknown * (sampledPassRate ?? 0), articles.length);
}

export function assessSource({
  fetches,
  articles,
  days,
  sampledImagePassRate,
}: {
  fetches: FetchFacts[];
  articles: ArticleFacts[];
  days: string[];
  sampledImagePassRate: number | null;
}): SourceQuality {
  const attempted = fetches.filter(
    (fetch) => fetch.outcome !== "skipped_backoff" && fetch.outcome !== "skipped_robots",
  );
  const succeeded = attempted.filter((fetch) => fetch.outcome === "fetched" || fetch.outcome === "not_modified");
  const fetchSuccessRate = attempted.length === 0 ? null : succeeded.length / attempted.length;
  const medianNewPerDay =
    median(
      dailyCounts(
        articles.map((article) => article.firstSeenAt),
        days,
      ),
    ) ?? 0;
  const delays = articles
    .filter((article) => !article.publishedAtEstimated)
    .map((article) => Math.max(0, (article.firstSeenAt.getTime() - article.publishedAt.getTime()) / 60_000));
  const excerptShare = share(articles.filter(isUsableExcerpt).length, articles.length);
  const imageShare = usableImageShare(articles, sampledImagePassRate);
  const replacementCharacters = articles.reduce(
    (sum, article) => sum + `${article.title}${article.standfirst ?? ""}`.split("�").length - 1,
    0,
  );

  const reasons: string[] = [];
  if (fetchSuccessRate === null || fetchSuccessRate < thresholds.fetchSuccessRate) {
    reasons.push("fetches fail too often");
  }
  if (medianNewPerDay < thresholds.medianNewPerDay) {
    reasons.push("too few new articles a day");
  }
  if (excerptShare < thresholds.excerptShare) {
    reasons.push("too few usable excerpts");
  }
  const imageReason = imageShare < thresholds.imageShare ? "too few usable images" : null;

  return {
    articles: articles.length,
    fetchSuccessRate,
    medianNewPerDay,
    medianDelayMinutes: median(delays),
    excerptShare,
    bylineShare: share(articles.filter((article) => article.byline !== null).length, articles.length),
    imageShare,
    replacementCharacters,
    usable: reasons.length === 0 && imageReason === null,
    usableTextOnly: reasons.length === 0,
    reasons: imageReason === null ? reasons : [...reasons, imageReason],
  };
}

export function assessPaper(
  paper: StarterPaper,
  sources: { id: string; papers: StarterPaper[]; quality: SourceQuality; articles: ArticleFacts[] }[],
  days: string[],
  sampledImagePassRates: Map<string, number | null>,
): PaperQuality {
  const counted = sources.filter(
    (candidate) =>
      candidate.papers.includes(paper) &&
      (candidate.quality.usable || (paper === textOnlyAllowedIn && candidate.quality.usableTextOnly)),
  );
  const perDay = days.map(() => 0);
  for (const candidate of counted) {
    dailyCounts(
      candidate.articles.map((article) => article.firstSeenAt),
      days,
    ).forEach((count, index) => {
      perDay[index] = (perDay[index] ?? 0) + count;
    });
  }
  const imageWeighted = counted.reduce(
    (sum, candidate) =>
      sum +
      usableImageShare(candidate.articles, sampledImagePassRates.get(candidate.id) ?? null) * candidate.articles.length,
    0,
  );
  const articleCount = counted.reduce((sum, candidate) => sum + candidate.articles.length, 0);
  const medianStoriesPerDay = median(perDay) ?? 0;
  const imageShare = share(imageWeighted, articleCount);

  const reasons: string[] = [];
  if (counted.length < thresholds.paperUsableSources) {
    reasons.push(`only ${counted.length} usable ${counted.length === 1 ? "source" : "sources"}`);
  }
  if (medianStoriesPerDay < thresholds.paperMedianStoriesPerDay) {
    reasons.push("too few new stories a day");
  }
  if (imageShare < thresholds.paperImageShare) {
    reasons.push("too few stories with a usable image");
  }
  return {
    paper,
    usableSources: counted.map((candidate) => candidate.id),
    medianStoriesPerDay,
    imageShare,
    usable: reasons.length === 0,
    reasons,
  };
}
