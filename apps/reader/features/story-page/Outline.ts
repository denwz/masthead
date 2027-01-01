import { isDoor } from "./Door";
import { namesNextPage } from "./MorePages";
import type { PageNode } from "./ReadPage";

/** Where a line stands: among the story's, beside it, or in a part that the page keeps hidden. */
type Place = "story" | "beside" | "hidden";

/** What stands on a page, one after the other: a line of text, a picture, or something the paper can't show. */
export type PagePart =
  | { kind: "text"; text: string; letters: string; words: number; isLinks: boolean; place: Place }
  | { kind: "picture" }
  | { kind: "unprintable" };

export type NodeKind = "element" | "text" | "picture" | "unprintable" | "beside" | "caption" | "hidden";

/** Elements that begin and end a line of text. */
const lineElements = new Set(
  (
    "address article aside blockquote body br button center dd details div dl dt fieldset figcaption figure footer " +
    "form h1 h2 h3 h4 h5 h6 header hr html li main ol p pre section table tbody td tfoot th thead tr ul"
  ).split(" "),
);
/** A line that is links for this part or more leads to other pages. */
const mostlyLinks = 0.6;
/** Lines with fewer words than this are labels, dates and buttons, until together they have more. */
const fewestWords = 8;
/** Shorter than this, a line can stand on a page twice, such as a button's. */
const fewestLetters = 20;
/** How far a short line is looked for, so that many of them don't take long. */
const nearby = 2_000;
/** A page asks to pay, or to go to the next page, in the first lines after what it shows of a story. */
const linesAfter = 6;
/** The words of a share button or a subject, of which there can be many before those lines. */
const mostWordsInButton = 2;
const mostButtons = 30;

const sentenceEnd = /[.!?…]["”’»)]*$/;

const notLetters = new RegExp(String.raw`[^\p{L}\p{N}]+`, "gu");

export function lettersOf(text: string): string {
  return text.replace(notLetters, "").toLowerCase();
}

/** The page in the order it is read. */
export function outlineOf(page: Pick<PageNode, "childNodes">, kindOf: (node: PageNode) => NodeKind | null): PagePart[] {
  const parts: PagePart[] = [];
  let text = "";
  let linked = 0;
  const endLine = (place: Place): void => {
    const letters = lettersOf(text);
    if (letters !== "") {
      const words = text.split(/\s+/).filter((word) => word !== "").length;
      const isLinks = linked >= text.trim().length * mostlyLinks;
      parts.push({ kind: "text", text: text.trim(), letters, words, isLinks, place });
    }
    text = "";
    linked = 0;
  };
  const walk = (
    node: Pick<PageNode, "childNodes">,
    { place, inLink, seesInside }: { place: Place; inLink: boolean; seesInside: boolean },
  ): void => {
    for (const child of node.childNodes) {
      const kind = kindOf(child);
      if (kind === "text") {
        text += child.textContent;
        linked += inLink ? child.textContent.trim().length : 0;
      } else if (kind === "picture" || kind === "unprintable") {
        if (seesInside || (kind === "picture" && place === "beside")) {
          endLine(place);
          parts.push({ kind });
        }
      } else if (kind !== null) {
        const inside = place !== "story" || kind === "element" ? place : kind === "caption" ? "beside" : kind;
        const isLine = inside !== place || lineElements.has(child.localName ?? "");
        if (isLine) {
          endLine(place);
        }
        const sees = seesInside && (kind === "element" || kind === "caption");
        walk(child, { place: inside, inLink: inLink || child.localName === "a", seesInside: sees });
        if (isLine) {
          endLine(inside);
        }
      }
    }
  };
  walk(page, { place: "story", inLink: false, seesInside: true });
  endLine("story");
  return parts;
}

type Found = { story: readonly string[]; title: string; copy: string };

/** Why the story that was found isn't all that the page has of it, or null when it is (spec 024, item 3). */
export function missingFrom(parts: readonly PagePart[], found: Found): string | null {
  const place = placeOf(parts, found.story);
  if (place === null) {
    return "the story could not be found back on the page";
  }
  const { start, end } = place;
  return missingWithin(parts.slice(start, end + 1), found) ?? missingAfter(parts.slice(end + 1));
}

/** Whether a picture stands between the first and the last line of the story. */
export function holdsPicture(parts: readonly PagePart[], story: readonly string[]): boolean {
  const place = placeOf(parts, story);
  return place !== null && parts.slice(place.start, place.end).some(({ kind }) => kind === "picture");
}

function placeOf(parts: readonly PagePart[], story: readonly string[]): { start: number; end: number } | null {
  const first = lettersOf(story[0] ?? "");
  const last = lettersOf(story.at(-1) ?? "");
  const isEdge = (part: PagePart, block: string, touches: (longer: string, shorter: string) => boolean): boolean => {
    if (part.kind !== "text" || part.place !== "story") {
      return false;
    }
    const [longer, shorter] = part.letters.length > block.length ? [part.letters, block] : [block, part.letters];
    return longer === shorter || (shorter.length >= fewestLetters && touches(longer, shorter));
  };
  const start = parts.findIndex((part) => isEdge(part, first, (longer, shorter) => longer.startsWith(shorter)));
  const end = parts.findLastIndex((part) => isEdge(part, last, (longer, shorter) => longer.endsWith(shorter)));
  return start === -1 || end < start ? null : { start, end };
}

/** Finding a story takes parts away without a word. The title may be missing, and what the page's own copy lacks. */
function missingWithin(parts: readonly PagePart[], { story, title, copy }: Found): string | null {
  const whole = lettersOf(story.join(" "));
  const heading = lettersOf(title);
  const own = lettersOf(copy);
  const mayBeMissing = (letters: string) => heading.includes(letters) || (own !== "" && !own.includes(letters));
  let read = 0;
  let shortWords = 0;
  for (const part of parts) {
    if (part.kind === "unprintable") {
      return "the story holds something the paper can't show";
    }
    if (part.kind === "picture" || part.isLinks || part.place === "beside") {
      continue;
    }
    if (part.words < fewestWords) {
      const isThere = whole.slice(read, read + nearby).includes(part.letters);
      shortWords = isThere || part.place === "hidden" ? shortWords : shortWords + part.words;
      if (shortWords >= fewestWords && !mayBeMissing(part.letters)) {
        return "short lines between the story's would be missing";
      }
      continue;
    }
    const index = whole.indexOf(part.letters, read);
    if (index !== -1) {
      read = index + part.letters.length;
      shortWords = 0;
    } else if (!mayBeMissing(part.letters)) {
      return "a part between the story's lines would be missing";
    }
  }
  return null;
}

/** What follows the last line can say that the story goes on: a door, another page, or something a script fills. */
function missingAfter(parts: readonly PagePart[]): string | null {
  if (parts[0]?.kind === "unprintable") {
    return "the story ends with something the paper can't show";
  }
  const lines = parts.filter((part) => part.kind === "text");
  const hidden = lines
    .slice(0, 2)
    .find(({ place, words, isLinks }) => place === "hidden" && words >= fewestWords && !isLinks);
  if (hidden !== undefined) {
    return "the page hides more of the story";
  }
  const shown = lines.filter(({ place }) => place !== "hidden").slice(0, linesAfter + mostButtons);
  const next = shown.filter(({ words }) => words > mostWordsInButton).slice(0, linesAfter);
  if (next.some(({ text }) => isDoor(text))) {
    return "the page asks for something before it shows the rest";
  }
  if (shown.some(({ text }) => namesNextPage(text))) {
    return "the story has more pages";
  }
  const [first] = lines;
  if (first?.place === "story" && !first.isLinks && first.words >= 3 && sentenceEnd.test(first.text)) {
    return "a sentence after the story's last line would be missing";
  }
  return null;
}
