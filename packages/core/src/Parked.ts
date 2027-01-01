import { type EditionBundle, paperDay } from "./Bundle.ts";
import { canonicalUrl } from "./CanonicalUrl.ts";
import { checked, fail, flag, listAt, nullableText, number, objectAt, text } from "./Parse.ts";

/** A web page the reader saved for their next paper (docs/specs/021-your-whole-morning.md, step 1). */
export type ParkedLink = {
  /** The address as the reader gave it: this is the page that opens. */
  url: string;
  /** Null when none came with the address, and none could be read. */
  title: string | null;
  /** One line by the publisher about the page, as it stands there; null when it has none or wasn't opened. */
  summary: string | null;
  /** The page still has to be opened once to read its title and summary. */
  needsTitle: boolean;
  /** The site's name in its address, such as "theguardian.com". */
  site: string;
  parkedAt: number;
  /** The day "YYYY-MM-DD" of the last paper it was printed in; null while it waits for its first. */
  printedOn: string | null;
  /** The reader wants it in the next paper as well. */
  isKept: boolean;
};

export type Parked = {
  /** In the order they were parked. */
  links: ParkedLink[];
  /** The date of the newest paper that was opened: what is parked after that waits for the next. */
  lastPrinted: string | null;
};

export const nothingParked: Parked = { links: [], lastPrinted: null };
export const parkedVersion = 1;
/** A paper prints this many at most, so that no pile grows in it. */
export const mostParkedPrinted = 10;
/** How long the list at the end of the paper holds what was printed. */
export const parkedKeptDays = 30;
/** Its id holds a letter that the ids of the reader's own Sections never do. */
export const parkedSection = { id: "parked:links", name: "Parked" };

const longestTitle = 200;
const longestSummary = 200;
const dayMs = 24 * 60 * 60 * 1000;

function webAddress(address: string): URL | null {
  return canonicalUrl(address, address) === null ? null : new URL(address);
}

/** The punctuation of a sentence after an address, and a bracket that was opened before it. */
function withoutSentence(address: string): string {
  const bare = address.replace(/[.,;:!?"'”’>\]]+$/, "");
  return bare.endsWith(")") && !bare.includes("(") ? withoutSentence(bare.slice(0, -1)) : bare;
}

/**
 * The web address in what the reader pasted: an address, one without its https, or one in a line of text. Null when
 * there are more, because parking opens a page and a pasted letter also holds the link that ends the subscription.
 */
export function parkedAddress(pasted: string): string | null {
  const given = pasted.trim();
  const [inText, another] = new Set(given.match(/https?:\/\/\S+/gi));
  if (inText !== undefined) {
    return another === undefined ? (webAddress(withoutSentence(inText))?.toString() ?? null) : null;
  }
  return /^[^\s:@/?#]+\.[^\s:@/?#]+(?:[/?#]\S*)?$/.test(given)
    ? (webAddress(`https://${given}`)?.toString() ?? null)
    : null;
}

export function siteOf(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}

/** On one line; a longer one ends between two words, and shows that it goes on. */
function onOneLine(given: string | null, longest: number): string | null {
  const line = (given ?? "").replace(/\s+/g, " ").trim();
  const letters = [...line];
  if (letters.length <= longest) {
    return line === "" ? null : line;
  }
  const start = letters.slice(0, longest).join("");
  return `${start.slice(0, start.lastIndexOf(" ") + 1 || undefined).trimEnd()}…`;
}

function titleFrom(given: string | null): string | null {
  return onOneLine(given, longestTitle);
}

/** Null when it only repeats the title. */
function summaryFrom(given: string | null, title: string | null): string | null {
  const line = onOneLine(given, longestSummary);
  return line === title ? null : line;
}

function pageOf(url: string): string | null {
  return canonicalUrl(url, url);
}

function changed(parked: Parked, url: string, change: (link: ParkedLink) => ParkedLink): Parked {
  return { ...parked, links: parked.links.map((link) => (link.url === url ? change(link) : link)) };
}

/** A page as the reader hands it over: pasted, or shared from another app with what that app knew of it. */
export type PageToPark = { url: string; title: string | null; summary?: string | null; at: number };

/** Parks a page for the next paper. One that is there already stays where it is, and is printed again if it was before. */
export function park(parked: Parked, given: PageToPark): Parked {
  const page = pageOf(given.url);
  const title = titleFrom(given.title);
  const there = parked.links.find((link) => pageOf(link.url) === page);
  if (there !== undefined) {
    return changed(parked, there.url, (link) => ({
      ...link,
      title: link.title ?? title,
      summary: link.summary ?? summaryFrom(given.summary ?? null, title),
      needsTitle: link.needsTitle && title === null,
      isKept: link.printedOn !== null,
    }));
  }
  const link: ParkedLink = {
    url: given.url,
    title,
    summary: summaryFrom(given.summary ?? null, title),
    needsTitle: title === null,
    site: siteOf(given.url),
    parkedAt: given.at,
    printedOn: null,
    isKept: false,
  };
  return { ...parked, links: [...parked.links, link] };
}

/** What opening a page for its title brought, null when it brought nothing. What was known already stays. */
export function titleLink(
  parked: Parked,
  url: string,
  found: { title: string | null; summary: string | null; site: string } | null,
): Parked {
  return changed(parked, url, (link) => {
    const title = link.title ?? titleFrom(found?.title ?? null);
    const summary = link.summary ?? summaryFrom(found?.summary ?? null, title);
    return { ...link, needsTitle: false, title, summary, site: found?.site ?? link.site };
  });
}

/** "Keep for the next paper", and back. */
export function keepLink(parked: Parked, url: string, isKept: boolean): Parked {
  return changed(parked, url, (link) => ({ ...link, isKept }));
}

function isWaiting({ printedOn, isKept }: ParkedLink): boolean {
  return printedOn === null || isKept;
}

/** Takes a page out of the next paper. One that was printed stays in the paper it was printed in. */
export function takeOutLink(parked: Parked, url: string): Parked {
  const links = parked.links.filter((link) => link.url !== url || link.printedOn !== null);
  return keepLink({ ...parked, links }, url, false);
}

export function waitingLinks({ links }: Parked): ParkedLink[] {
  return links.filter(isWaiting);
}

/** What was printed in the last weeks and doesn't wait for another paper, the newest paper first. */
export function pastLinks({ links }: Parked): ParkedLink[] {
  return links
    .filter((link) => !isWaiting(link))
    .sort((a, b) => Date.parse(b.printedOn as string) - Date.parse(a.printedOn as string));
}

export function linksPrintedOn({ links }: Parked, day: string): ParkedLink[] {
  return links.filter((link) => link.printedOn === day);
}

type PaperDates = Pick<EditionBundle, "date" | "printedOn">;

/**
 * Prints what waits in this paper, when the reader opens it for the first time: the oldest first. Opened
 * again, the paper holds the same, so what was parked meanwhile waits for the next one.
 */
export function printParked(parked: Parked, paper: PaperDates): Parked {
  return parked.lastPrinted !== null && paper.date <= parked.lastPrinted ? parked : printWaiting(parked, paper);
}

/**
 * Prints what waits in this paper, also when an earlier one of that day was printed: the reader asked for another
 * (step 3). What that one held stays in, because the new paper takes its place. It holds ten in all as well. The paper
 * that is still due that day has a later date, so it prints what is parked until then.
 */
export function printWaiting(parked: Parked, paper: PaperDates): Parked {
  const day = paperDay(paper);
  const room = Math.max(0, mostParkedPrinted - linksPrintedOn(parked, day).length);
  const printing = new Set(waitingLinks(parked).slice(0, room));
  const oldest = Date.parse(day) - parkedKeptDays * dayMs;
  return {
    lastPrinted: parked.lastPrinted !== null && parked.lastPrinted > paper.date ? parked.lastPrinted : paper.date,
    links: parked.links
      .filter((link) => isWaiting(link) || Date.parse(link.printedOn as string) >= oldest)
      .map((link) => (printing.has(link) ? { ...link, printedOn: day, isKept: false } : link)),
  };
}

export type ParsedParked = { ok: true; parked: Parked } | { ok: false; reason: string };

/** What the phone keeps, checked, because an older or broken file must never stop the paper. */
export function parseParked(json: unknown): ParsedParked {
  const result = checked((): Parked => {
    const fields = objectAt(json, "parked");
    if (fields.version !== parkedVersion) {
      return fail("parked.version", `is not ${parkedVersion}`);
    }
    return {
      lastPrinted: nullableText(fields, "lastPrinted", "parked"),
      links: listAt(fields.links, "parked.links").map((value, index) => {
        const path = `parked.links[${index}]`;
        const link = objectAt(value, path);
        const url = text(link, "url", path);
        if (webAddress(url) === null) {
          return fail(`${path}.url`, "is not a web address");
        }
        return {
          url,
          title: nullableText(link, "title", path),
          summary: nullableText(link, "summary", path),
          needsTitle: flag(link, "needsTitle", path),
          site: text(link, "site", path),
          parkedAt: number(link, "parkedAt", path),
          printedOn: nullableText(link, "printedOn", path),
          isKept: flag(link, "isKept", path),
        };
      }),
    };
  });
  return result.ok ? { ok: true, parked: result.value } : result;
}

export type ParsedSharedPage = { ok: true; page: PageToPark } | { ok: false; reason: string };

/** What the share button wrote down, checked: its words come from a web page. */
export function parseSharedPage(json: unknown): ParsedSharedPage {
  const result = checked((): PageToPark => {
    const fields = objectAt(json, "shared");
    const url = text(fields, "url", "shared");
    if (webAddress(url) === null) {
      return fail("shared.url", "is not a web address");
    }
    return {
      url,
      title: nullableText(fields, "title", "shared"),
      summary: nullableText(fields, "summary", "shared"),
      at: number(fields, "at", "shared"),
    };
  });
  return result.ok ? { ok: true, page: result.value } : result;
}
