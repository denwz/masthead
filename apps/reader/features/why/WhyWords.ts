import {
  constants,
  type EditionBundle,
  type EditionItem,
  ownPaperId,
  type Reason,
  type TrustTier,
  paperDay,
  type PrintedFeed,
} from "@slowpaper/core";
import type { LedgerLine, PaperRulesViewProps } from "@slowpaper/ui";

import { published } from "../article/ArticleWords";

const hour = 60 * 60 * 1000;
const halfLifeHours = constants.recencyHalfLifeMs / hour;
const fillDays = constants.fillLookbackMs / (24 * hour);
const { storiesPerSourcePerSection } = constants;
const { min: frontMin, max: frontMax, most: frontMost } = constants.frontPage;

export const whyLinkLabel = "Why is this here?";

export const whyHeading = "Why is this here?";

export const closingLine =
  "Nothing else decides what’s in your paper: not what you or anyone else reads, taps or shares.";

export const closeLabel = "Close";

export function rulesLinkLabel(paperName: string): string {
  return `See ${paperName}’s rules`;
}

/** "1st", "2nd", "3rd", "4th", "11th", "22nd". */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th");
  return `${n}${suffix}`;
}

function reasonOf<K extends Reason["kind"]>(item: EditionItem, kind: K): Extract<Reason, { kind: K }> | undefined {
  return item.reasons.find((reason): reason is Extract<Reason, { kind: K }> => reason.kind === kind);
}

function sectionName(bundle: EditionBundle, sectionId: string): string | null {
  return bundle.paper.sections.find((section) => section.id === sectionId)?.name ?? null;
}

function sourceName(bundle: EditionBundle, sourceId: string): string | null {
  return (
    bundle.sources[sourceId] ?? bundle.paper.rules?.sources.find((source) => source.sourceId === sourceId)?.name ?? null
  );
}

/** The feed the reader brought in themselves: typed in, or ticked on one of our lists. */
function readersFeed(bundle: EditionBundle, sourceId: string): PrintedFeed | undefined {
  return bundle.paper.rules?.sources.find((source) => source.sourceId === sourceId)?.feed;
}

/**
 * Whether every source of the Paper has the same trust. Without the Paper's rules (an older bundle) only the
 * story's own tier is known, and only Starter Papers printed such bundles, every source of them "normal".
 */
function sameTrust(bundle: EditionBundle, tier: TrustTier): boolean {
  const rules = bundle.paper.rules;
  if (rules === null) {
    return tier === "normal";
  }
  return new Set(rules.sources.map((source) => source.trust)).size <= 1;
}

const trustEffect: Record<TrustTier, string> = {
  trusted: ", so its stories count for more",
  normal: ": its stories count neither more nor less",
  occasional: ", so its stories count for less",
};

/** "your" in the reader's own Paper, whose name ("…, yours") reads badly with "’s"; the Paper's name elsewhere. */
function whose(bundle: EditionBundle): string {
  return bundle.paper.id === ownPaperId ? "your" : `${bundle.paper.name}’s`;
}

/** Who set the trust: the reader in their own Paper, the Paper itself in a Starter Paper. */
function whoCounts(bundle: EditionBundle): string {
  return bundle.paper.id === ownPaperId ? "You count" : `${bundle.paper.name} counts`;
}

function paperNamed(bundle: EditionBundle): string {
  return bundle.paper.id === ownPaperId ? "your paper" : bundle.paper.name;
}

/** What only the reader's own Paper does with places its Front Page would leave empty (spec 015, item 6). */
function frontFillWords(bundle: EditionBundle): string {
  return bundle.paper.id === ownPaperId
    ? ` Places that would stay empty can go to more stories from one publisher, at most ${frontMost.perSource} from one source.`
    : "";
}

function sectionLine(bundle: EditionBundle, reason: Extract<Reason, { kind: "section" }>): string | null {
  const section = sectionName(bundle, reason.sectionId);
  if (section === null) {
    return null;
  }
  if (reason.via === "keyword") {
    return `In ${section}, because it mentions “${reason.keyword}”, a word ${section} looks for.`;
  }
  const source = sourceName(bundle, reason.sourceId);
  return source === null
    ? null
    : `In ${section}, because ${whose(bundle)} ${section} section takes stories from ${source}.`;
}

/** Who has the event, which isn't only who has something new about it (spec 022, item 7). */
function eventLine(
  bundle: EditionBundle,
  item: EditionItem,
  { alsoIn, leads }: Extract<Reason, { kind: "event" }>,
): string | null {
  const names = [item.article.sourceId, ...alsoIn].map((sourceId) => sourceName(bundle, sourceId));
  if (!names.every((name) => name !== null)) {
    return null;
  }
  const list = `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${names.length} publishers in ${paperNamed(bundle)} have this: ${list}.${leads === true ? " This is the newest report." : ""}`;
}

function placeLine(bundle: EditionBundle, item: EditionItem): string | null {
  const front = reasonOf(item, "front_page");
  if (front !== undefined && reasonOf(item, "event")?.leads === true) {
    return `It leads the front page, because, of the new stories from the last 24 hours, none has more publishers in ${paperNamed(bundle)}. Between equals, the higher score leads.`;
  }
  if (front !== undefined) {
    return (
      `On the front page, ${ordinal(front.rank)} of ${bundle.edition.frontPage.length}. ` +
      `The front page takes new stories before older ones, each time the highest-scoring from as many publishers as it can: at most ${frontMost.perSection} from one section ` +
      `and ${frontMost.perPublisher} from one publisher.${frontFillWords(bundle)}`
    );
  }
  const home = bundle.edition.sections.find((section) =>
    section.items.some((candidate) => candidate.storyKey === item.storyKey),
  );
  const name = home === undefined ? null : sectionName(bundle, home.sectionId);
  if (home === undefined || name === null) {
    return null;
  }
  const rank = home.items.findIndex((candidate) => candidate.storyKey === item.storyKey) + 1;
  return `${ordinal(rank)} of ${home.items.length} in ${name}.`;
}

/**
 * Why a story is in the paper, in the paper's voice and the order of docs/specs/008-why-is-this-here.md, item 2.
 * A line whose reason is missing, or names what the bundle cannot name, is left out rather than guessed.
 */
export function explanation(bundle: EditionBundle, item: EditionItem): LedgerLine[] {
  const lines: LedgerLine[] = [];
  const add = (label: string, text: string | null): void => {
    if (text !== null) {
      lines.push({ label, text });
    }
  };
  const shown = sourceName(bundle, item.article.sourceId);
  const section = reasonOf(item, "section");
  add("Section", section === undefined ? null : sectionLine(bundle, section));
  const feed = readersFeed(bundle, item.article.sourceId);
  if (shown !== null && feed !== undefined) {
    add(
      "Added by you",
      feed.suggested === true
        ? `You added ${shown} from one of our lists.`
        : `You added ${shown} by its address. Slowpaper hasn’t checked it.`,
    );
  }
  add("Place", placeLine(bundle, item));

  const event = reasonOf(item, "event");
  const coverage = reasonOf(item, "coverage");
  if (event !== undefined) {
    add("Reported by", eventLine(bundle, item, event));
  } else if (coverage !== undefined) {
    add(
      "Reported by",
      coverage.sources === 1
        ? shown === null
          ? null
          : `Only ${shown} reported it.`
        : `${coverage.sources} of the paper’s sources reported it.`,
    );
  }

  const recency = reasonOf(item, "recency");
  if (recency !== undefined) {
    // A site the reader added is asked when the paper is printed, and may bring a story from after its hour. Such a
    // story counts as no newer than the paper, but its own time is the one to print.
    const at =
      feed !== undefined ? Math.max(recency.newestPublishedAt, item.article.publishedAt) : recency.newestPublishedAt;
    const time = published(at, { date: paperDay(bundle), timezone: bundle.paper.timezone });
    add("Published", `${time}. Newer stories count for more: a story’s weight halves every ${halfLifeHours} hours.`);
  }

  if (reasonOf(item, "filled") !== undefined) {
    add("Older story", "There was room, and this paper hadn’t printed it yet.");
  }

  const trust = reasonOf(item, "trust");
  if (trust !== undefined) {
    const trusted = sourceName(bundle, trust.sourceId);
    add(
      "Trust",
      sameTrust(bundle, trust.tier)
        ? `Every source in ${paperNamed(bundle)} counts the same.`
        : trusted === null
          ? null
          : `${whoCounts(bundle)} ${trusted} as ${trust.tier}${trustEffect[trust.tier]}.`,
    );
  }

  const cap = reasonOf(item, "source_cap");
  if (cap !== undefined) {
    const capped = sourceName(bundle, cap.sourceId);
    const where = section === undefined ? null : sectionName(bundle, section.sectionId);
    add(
      "Source",
      shown === null || capped === null || where === null
        ? null
        : `This is ${shown}’s report, because ${capped} already has ${storiesPerSourcePerSection} stories in ${where}.`,
    );
  }
  return lines;
}

/** The lines that lead to a rule the reader can change: everything that comes from the story's Section. */
const changeableLabels = new Set(["Section", "Place", "Trust", "Source"]);

/**
 * In the reader's own Paper, each line that comes from a rule leads to the Section that holds it (spec 009,
 * item 5). The front page's place, coverage and time are not rules, so they lead nowhere; nor does any line in
 * a Starter Paper, which keeps spec 008's read-only explanation.
 */
export function withChanges(
  bundle: EditionBundle,
  item: EditionItem,
  lines: LedgerLine[],
  openSection: (sectionId: string) => void,
): LedgerLine[] {
  const section = reasonOf(item, "section");
  const name = section === undefined ? null : sectionName(bundle, section.sectionId);
  if (bundle.paper.id !== ownPaperId || section === undefined || name === null) {
    return lines;
  }
  const onFrontPage = reasonOf(item, "front_page") !== undefined;
  return lines.map((line) =>
    changeableLabels.has(line.label) && !(line.label === "Place" && onFrontPage)
      ? { ...line, change: { label: `Change ${name}`, onPress: () => openSection(section.sectionId) } }
      : line,
  );
}

function storiesLine(count: number): string {
  return `Up to ${count} ${count === 1 ? "story" : "stories"}`;
}

/** The words of the Paper's rules (item 4); null for a bundle printed before the rules travelled with it. */
export function rulesWords(bundle: EditionBundle): PaperRulesViewProps | null {
  const rules = bundle.paper.rules;
  if (rules === null) {
    return null;
  }
  const names = new Map(rules.sources.map((source) => [source.sourceId, source.name]));
  /** A Starter Paper names the sources it doesn't count like the others; the editor shows the reader their own. */
  const countedLine = (tier: TrustTier, effect: "more" | "less"): string[] => {
    const counted = rules.sources.filter((source) => source.trust === tier).map((source) => source.name);
    return counted.length === 0
      ? []
      : [`Stories from ${counted.join(", ")} count for ${effect} in ${bundle.paper.name}.`];
  };
  const sameTiers = new Set(rules.sources.map((source) => source.trust)).size <= 1;
  return {
    title: `${bundle.paper.name}’s rules`,
    subtitle: "As this paper was printed.",
    sections: rules.sections.map((section) => ({
      name: sectionName(bundle, section.sectionId) as string,
      budget: storiesLine(section.budget),
      sources:
        section.sourceIds.length === 0
          ? "No sources."
          : section.sourceIds.map((sourceId) => names.get(sourceId) as string).join(", "),
    })),
    sharedHeading: "Every section",
    shared: [
      `At most ${storiesPerSourcePerSection} stories from one source in a section.`,
      ...(rules.sources.some(({ feed }) => feed !== undefined && feed.suggested !== true)
        ? [
            `A site you added yourself can also fill places that would stay empty. Some sources stay at ${storiesPerSourcePerSection}.`,
          ]
        : []),
      ...(rules.sources.some(({ feed }) => feed?.suggested === true)
        ? [
            `A site you added from our lists gets no place in a section where its publisher already has ${storiesPerSourcePerSection} stories.`,
            "The front page leads with the new story of the last 24 hours that most publishers in the paper have, when two or more do. Between equals, the higher score leads. It shows the newest report.",
          ]
        : []),
      `New stories come first. Places they leave go to stories from the last ${fillDays} days that the paper hadn’t printed.`,
      `The front page takes a quarter of the stories, from ${frontMin} to ${frontMax}: new before older, each time the highest-scoring from as many publishers as it can: at most ${frontMost.perSection} from one section and ${frontMost.perPublisher} from one publisher.${frontFillWords(bundle)}`,
      `A story counts for more the more of the paper’s sources report it, and the newer it is: its weight halves every ${halfLifeHours} hours.`,
      ...(sameTiers
        ? [`Every source in ${bundle.paper.name} counts the same.`]
        : bundle.paper.id === ownPaperId
          ? ["A source you count as trusted counts for more, and one you count as occasional for less."]
          : [...countedLine("trusted", "more"), ...countedLine("occasional", "less")]),
    ],
    closing: closingLine,
  };
}
