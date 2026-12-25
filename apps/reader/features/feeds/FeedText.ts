import { decodeHTML } from "entities/decode";

import { attributesOf, markup } from "./Markup";
import type { FeedImage } from "./ReadFeed";

/** Elements that only format words. All others stand apart from the words around them. */
const inlineElements = new Set(
  (
    "a abbr acronym b bdi bdo big cite code data del dfn em font i ins kbd label mark nobr q s samp small span " +
    "strike strong sub sup time tt u var wbr"
  ).split(" "),
);
/** Elements that begin and end a paragraph. */
const paragraphElements = new Set(
  "p div article section header footer blockquote figure figcaption ul ol li dl table tr pre h1 h2 h3 h4 h5 h6 hr".split(
    " ",
  ),
);
/** Characters without a shape that a screen can't show. */
const controlCharacters = /[\u0000-\u0008\u000E-\u001F\u007F]/g;

/** The paragraphs of a feed's HTML as plain text, in order: no tags or scripts, entities as letters. */
export function paragraphs(html: string): string[] {
  const found: string[] = [];
  let paragraph = "";
  let breaks = 0;
  const end = (): void => {
    found.push(paragraph);
    paragraph = "";
  };
  for (const part of markup(html)) {
    if (part.kind === "text") {
      const [first = "", ...others] = part.value.split(/\n[^\S\n]*\n/);
      paragraph += first;
      for (const next of others) {
        end();
        paragraph = next;
      }
      breaks = part.value.trim() === "" ? breaks : 0;
      continue;
    }
    const name = part.name.toLowerCase();
    if (paragraphElements.has(name)) {
      end();
    } else if (!inlineElements.has(name)) {
      paragraph += " ";
      breaks = name === "br" ? breaks + 1 : 0;
      if (breaks === 2) {
        end();
      }
    }
  }
  end();
  return found
    .map((text) => decodeHTML(text).replace(controlCharacters, "").replace(/\s+/g, " ").trim())
    .filter((text) => text !== "");
}

/** The words of a feed's HTML on one line. */
export function plainText(html: string): string {
  return paragraphs(html).join(" ");
}

/** Below this declared width or height, an image in the HTML is a tracking pixel or an icon. */
const smallestInlineImagePx = 100;

function pixels(size: string | undefined): number | undefined {
  const count = Number.parseInt(size ?? "", 10);
  return Number.isNaN(count) ? undefined : count;
}

/** The pictures in a feed's own HTML, in order. */
export function inlineImages(html: string): FeedImage[] {
  const images: FeedImage[] = [];
  for (const part of markup(html)) {
    if (part.kind === "tag" && part.name.toLowerCase() === "img") {
      const { src, ...size } = attributesOf(part.attributes);
      const [width, height] = [pixels(size.width), pixels(size.height)];
      if (src !== undefined && Math.min(width ?? Infinity, height ?? Infinity) >= smallestInlineImagePx) {
        images.push({ url: src, width });
      }
    }
  }
  return images;
}
