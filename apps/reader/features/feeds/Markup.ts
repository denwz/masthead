import { decodeHTML, decodeXML } from "entities/decode";

import { pauses } from "./Pauses";

export type MarkupPart =
  /** Text as it stands in the source, with its entities, or the inside of a CDATA section, which has none. */
  | { kind: "text"; value: string; literal: boolean }
  | {
      kind: "tag";
      name: string;
      closing: boolean;
      selfClosing: boolean;
      attributes: string;
      start: number;
      end: number;
    };

const tagStart = /<[!?/a-z_]/gi;
const quoteOrEnd = /["'>]/g;
const codeEnd = /<\/(?:script|style)/gi;

/** No tag has more quotes than this. One that does was made to hold the phone up, or is broken. */
const mostQuotes = 1_000;

/** Where a tag that starts at `from` ends, passing over ">" inside a quoted value; -1 when it never does, or not in reason. */
function tagEnd(source: string, from: number): number {
  quoteOrEnd.lastIndex = from;
  for (let quotes = 0; quotes <= mostQuotes; quotes += 1) {
    const found = quoteOrEnd.exec(source);
    if (found === null) {
      return -1;
    }
    if (found[0] === ">") {
      return found.index;
    }
    if (/=\s*$/.test(source.slice(Math.max(from, found.index - 8), found.index))) {
      const close = source.indexOf(found[0], found.index + 1);
      if (close === -1) {
        return -1;
      }
      quoteOrEnd.lastIndex = close + 1;
    }
  }
  return -1;
}

/** What stands between two markers, such as those of a comment; to the end of the source without the second. */
function between(source: string, from: number, close: string): { inside: string; next: number } {
  const end = source.indexOf(close, from);
  return end === -1
    ? { inside: source.slice(from), next: source.length }
    : { inside: source.slice(from, end), next: end + close.length };
}

/**
 * The tags and texts of an XML or HTML source, in order. It never looks at a place twice, so a hostile source
 * can't make it slow, and it runs and expands nothing: comments, instructions, a DOCTYPE with its entities, and what
 * stands inside a script or style are passed over. A tag that is never finished ends the reading.
 */
export function* markup(source: string): Generator<MarkupPart> {
  let position = 0;
  while (position < source.length) {
    tagStart.lastIndex = position;
    const start = tagStart.exec(source)?.index ?? source.length;
    if (start > position) {
      yield { kind: "text", value: source.slice(position, start), literal: false };
    }
    if (source.startsWith("<!--", start)) {
      position = between(source, start + 4, "-->").next;
    } else if (source.startsWith("<![CDATA[", start)) {
      const { inside, next } = between(source, start + 9, "]]>");
      yield { kind: "text", value: inside, literal: true };
      position = next;
    } else if (source.startsWith("<?", start)) {
      position = between(source, start + 2, "?>").next;
    } else if (source.startsWith("<!", start)) {
      position = declarationEnd(source, start);
    } else {
      const end = tagEnd(source, start + 1);
      if (end === -1) {
        return;
      }
      position = end + 1;
      const closing = source[start + 1] === "/";
      const selfClosing = source[end - 1] === "/";
      const inside = source.slice(start + (closing ? 2 : 1), selfClosing ? end - 1 : end);
      const name = /^[^\s/]*/.exec(inside)?.[0] ?? "";
      yield { kind: "tag", name, closing, selfClosing, attributes: inside.slice(name.length), start, end: position };
      if (!closing && !selfClosing && /^(?:script|style)$/i.test(name)) {
        codeEnd.lastIndex = position;
        position = codeEnd.exec(source)?.index ?? source.length;
      }
    }
  }
}

/** Where a declaration ends. A DOCTYPE may hold more of them between square brackets. */
function declarationEnd(source: string, start: number): number {
  const { inside, next } = between(source, start, ">");
  return inside.includes("[") ? between(source, between(source, start, "]").next, ">").next : next;
}

/** A name without a value matches too, so that a long one is passed over once, not letter by letter. */
const attributePattern = /([^\s=/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

/** The attributes of a tag are read this far. */
const longestAttributes = 5_000;

/** The attributes of a tag, by name in small letters, with their entities as letters. */
export function attributesOf(attributes: string): Partial<Record<string, string>> {
  return Object.fromEntries(
    [...attributes.slice(0, longestAttributes).matchAll(attributePattern)].map(
      ([, name = "", double, single, bare]) => [name.toLowerCase(), decodeHTML(double ?? single ?? bare ?? "")],
    ),
  );
}

export type XmlElement = {
  name: string;
  /** As they stand in the source: `attributesOf` reads them. */
  attributes: string;
  children: XmlElement[];
  /** The element's own text, entities as letters. */
  text: string;
  /** All that stands inside it, tags included, for a story written as XHTML. */
  inside: () => string;
};

/** An element's text is read this far, which is more than is used of any story. */
const longestText = 100_000;
/** An element's children are kept so far: twice the stories that are read of a feed. */
const mostChildren = 2_000;
/** Deeper than any feed goes. */
const deepestElement = 100;

export class MarkupError extends Error {
  override name = "MarkupError";
}

/** The first element of an XML document with all inside it. Fails when it isn't there or isn't finished. */
export async function parseXml(source: string): Promise<XmlElement> {
  const open: { element: XmlElement; from: number }[] = [];
  const pause = pauses();
  for (const part of markup(source)) {
    if (pause.isDue()) {
      await pause.take();
    }
    const current = open.at(-1);
    if (part.kind === "text") {
      if (current !== undefined) {
        const value = part.value.slice(0, longestText - current.element.text.length);
        current.element.text += part.literal ? value : decodeXML(value);
      }
    } else if (!part.closing) {
      const element = { name: part.name, attributes: part.attributes, children: [], text: "", inside: () => "" };
      if (current !== undefined && current.element.children.length < mostChildren) {
        current.element.children.push(element);
      }
      if (part.selfClosing) {
        continue;
      }
      if (open.length === deepestElement) {
        throw new MarkupError("Too many elements inside each other");
      }
      open.push({ element, from: part.end });
    } else {
      if (current?.element.name !== part.name) {
        throw new MarkupError(`</${part.name}> closes nothing`);
      }
      open.pop();
      current.element.inside = () => source.slice(current.from, part.start);
      if (open.length === 0) {
        return current.element;
      }
    }
  }
  throw new MarkupError("The document ends too early");
}
