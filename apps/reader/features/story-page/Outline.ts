import type { PageNode } from "./ReadPage";

/** What stands on a page, one after the other: a line of text, a picture, or something the paper can't show. */
export type PagePart =
  { kind: "text"; letters: string; words: number; isLinks: boolean } | { kind: "picture" } | { kind: "unprintable" };

/** Elements that begin and end a line of text. */
const lines = new Set(
  (
    "address article aside blockquote body br center dd details div dl dt fieldset figcaption figure footer form h1 h2 " +
    "h3 h4 h5 h6 header hr html li main ol p pre section table tbody td tfoot th thead tr ul"
  ).split(" "),
);
/** A line that is links for this part or more leads to other pages. */
const mostlyLinks = 0.6;
/** Fewer words than this are a label, a date or a button, which a story can do without. */
const fewestWords = 8;

export function lettersOf(text: string): string {
  return text.replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
}

export type NodeKind = "element" | "text" | "picture" | "unprintable" | "beside" | "caption";

/**
 * The page in the order it is read. Of a caption only its pictures and what the paper can't show are kept, and of what
 * stands beside a story only the pictures.
 */
export function outlineOf(page: Pick<PageNode, "childNodes">, kindOf: (node: PageNode) => NodeKind | null): PagePart[] {
  const parts: PagePart[] = [];
  let text = "";
  let linked = 0;
  const endLine = (): void => {
    const letters = lettersOf(text);
    if (letters !== "") {
      const words = text.split(/\s+/).filter((word) => word !== "").length;
      parts.push({ kind: "text", letters, words, isLinks: linked >= text.trim().length * mostlyLinks });
    }
    text = "";
    linked = 0;
  };
  const walk = (node: Pick<PageNode, "childNodes">, within: "story" | "beside" | "caption", inLink: boolean): void => {
    for (const child of node.childNodes) {
      const kind = kindOf(child);
      if (kind === "text") {
        if (within === "story") {
          text += child.textContent;
          linked += inLink ? child.textContent.trim().length : 0;
        }
      } else if (kind === "picture" || kind === "unprintable") {
        if (kind === "picture" || within !== "beside") {
          endLine();
          parts.push({ kind });
        }
      } else if (kind !== null) {
        const isLine = lines.has(child.localName ?? "");
        if (isLine) {
          endLine();
        }
        const inside = within === "story" && kind !== "element" ? kind : within;
        walk(child, inside, inLink || child.localName === "a");
        if (isLine) {
          endLine();
        }
      }
    }
  };
  walk(page, "story", false);
  endLine();
  return parts;
}

/**
 * What stands on the page between the first and the last line of the story that was found, or null when some of that
 * isn't in the story: finding one takes parts away without a word (spec 024, item 3). The page's title may be missing, and
 * so may what its own copy of the story leaves out.
 */
export function partsWithin(
  parts: readonly PagePart[],
  { story, title, copy }: { story: readonly string[]; title: string; copy: string },
): { hasPicture: boolean } | null {
  const [first = "", last = ""] = [story[0], story.at(-1)].map((line) => lettersOf(line ?? ""));
  const start = parts.findIndex((part) => part.kind === "text" && isEdge(part.letters, first, startsWith));
  const end = parts.findLastIndex((part) => part.kind === "text" && isEdge(part.letters, last, endsWith));
  if (start === -1 || end < start) {
    return null;
  }
  const whole = lettersOf(story.join(" "));
  const heading = lettersOf(title);
  const own = lettersOf(copy);
  const mayBeMissing = (letters: string) => heading.includes(letters) || (own !== "" && !own.includes(letters));
  let read = 0;
  let hasPicture = false;
  for (const part of parts.slice(start, end + 1)) {
    if (part.kind === "unprintable") {
      return null;
    }
    if (part.kind === "picture") {
      hasPicture = true;
    } else if (part.words >= fewestWords && !part.isLinks) {
      const index = whole.indexOf(part.letters, read);
      if (index !== -1) {
        read = index + part.letters.length;
      } else if (!mayBeMissing(part.letters)) {
        return null;
      }
    }
  }
  return { hasPicture };
}

/** Shorter than this, a line can stand on a page twice, such as a button's. */
const fewestLetters = 20;

function isEdge(line: string, block: string, touches: (longer: string, shorter: string) => boolean): boolean {
  const [longer, shorter] = line.length > block.length ? [line, block] : [block, line];
  return line === block || (shorter.length >= fewestLetters && touches(longer, shorter));
}

function startsWith(text: string, start: string): boolean {
  return text.startsWith(start);
}

function endsWith(text: string, end: string): boolean {
  return text.endsWith(end);
}
