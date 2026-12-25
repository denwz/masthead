import { type TextBlock, type TextRun, truncationMark } from "@slowpaper/core";
import { type DefaultTreeAdapterTypes, html, parseFragment } from "parse5";

import { withoutNul } from "./Text.ts";

type Node = DefaultTreeAdapterTypes.ChildNode;
type Element = DefaultTreeAdapterTypes.Element;

/** Thrown inside the conversion only: something in the story can't be shown, so none of it is taken. */
class NotWhole extends Error {}

function names(list: string): Set<string> {
  return new Set(list.split(" "));
}

const inline = names("a abbr acronym b bdi bdo big cite code data dfn em font i kbd mark nobr q samp small span");
const alsoInline = names("strong sub sup time tt u var wbr ins");
const containers = names("address article aside center div footer header main p section");
const headings = names("h1 h2 h3 h4 h5 h6");
const emphasised = names("cite dfn em i var");
const strong = names("b strong");
/** Pictures, and what belongs to them: the paper says that they are left out. */
const pictures = names("figcaption figure img picture svg");
/** Not part of the story: a page's menus and buttons, and what a browser never shows. */
const besideTheStory = names("button link meta nav style");
/** What a picture's frame or a button never holds: a tag left open has taken in the rest of the story. */
const storyParts = names("blockquote h1 h2 h3 h4 h5 h6 ol p pre table ul");
/** A page's lists of links sit in a menu; the rest of the story does not. */
const menuParts = names("ol ul");
/** Deeper than any story, and far shallower than what would exhaust the stack. */
const deepest = 200;
/** A picture and its caption: WordPress's older way, EFF's, and NASA's own for one picture and for several. */
const captioned = /\b(wp-caption|caption-(?:center|left|right)|hds-media|wp-block-nasa-blocks-image-carousel)\b/;
/** A line of the story repeated in large type beside it, which some feeds send as a paragraph like any other. */
const pullQuote = /\bpull-?quote\b/;
/** What NASA's pages put around a story: menus, its headline once more, and links to other pages. */
const besideNasaStory = new RegExp(
  `\\bwp-block-nasa-blocks-(${[
    "article-intro",
    "credits-and-details",
    "featured-link-list",
    "hdsnav",
    "listicle",
    "related-articles",
    "related-link",
    "secondary-navigation",
    "social-media-links",
    "topic-cards",
  ].join("|")})(?![\\w-])`,
);
/** Any other part of a NASA page could belong to the story, so a story that has one isn't taken. */
const nasaBlock = /\bwp-block-nasa-blocks-/;
/** A post, sound, chart or video that a script would draw in its place. EFF calls its own "mytube". */
const embed = new RegExp(
  `\\b(${[
    "bluesky-embed",
    "fb-(?:post|video)",
    "flourish-embed",
    "infogram-embed",
    "instagram-media",
    "mastodon-embed",
    "mytube",
    "reddit-embed-bq",
    "text-post-media",
    "tiktok-embed",
    "twitter-tweet",
    "wp-block-embed",
    "wp-embedded-content",
  ].join("|")})\\b`,
);
/** What a page shows without scripts, when that is only the picture that a script would load later. */
const onlyPictures = /^\s*(?:<img\b[^>]*>\s*)*$/;

const raised = new Map(
  Object.entries({ "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷" }),
);
for (const [plain, small] of Object.entries({ "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻", "−": "⁻", n: "ⁿ" })) {
  raised.set(plain, small);
}
const lowered = new Map([..."0123456789+-"].map((plain, index) => [plain, "₀₁₂₃₄₅₆₇₈₉₊₋"[index] as string]));

/** A heading that is only the name of a picture's file, which an editor's tools can leave behind. */
const pictureFile = /^[\w-]+\.(?:gif|jpe?g|png|webp)$/i;

/** WordPress closes its feeds with this line, and the end of the story in the paper says the same. */
const feedFooter = /^The post .+ appeared first on .+\.$/;

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function attribute(element: Element, name: string): string | undefined {
  return element.attrs.find((entry) => entry.name === name)?.value;
}

function textOf(node: Node): string {
  if (node.nodeName === "#text") {
    return (node as DefaultTreeAdapterTypes.TextNode).value;
  }
  return isElement(node) ? node.childNodes.map(textOf).join("") : "";
}

/** H₂O and 10⁶ keep their meaning only in small figures; ordinals such as 5th read the same on the line. */
function small(element: Element, figures: ReadonlyMap<string, string>): string {
  const plain = textOf(element).trim();
  if (/^(st|nd|rd|th|TM|SM|®|™)$/.test(plain)) {
    return plain;
  }
  return [...plain]
    .map((character) => {
      const figure = figures.get(character);
      if (figure === undefined) {
        throw new NotWhole(`<${element.tagName}>${plain}`);
      }
      return figure;
    })
    .join("");
}

function tagsIn(element: Element): Element[] {
  return element.childNodes.filter(isElement).flatMap((child) => [child, ...tagsIn(child)]);
}

function isTooDeep(nodes: readonly Node[]): boolean {
  let level = nodes;
  for (let depth = 0; depth < deepest && level.length > 0; depth += 1) {
    level = level.filter(isElement).flatMap((element) => element.childNodes);
  }
  return level.length > 0;
}

type Style = Omit<TextRun, "text">;

/** Gathers runs into blocks, with a page's own rules for spaces: none at the ends, one between words. */
class Blocks {
  readonly done: TextBlock[] = [];
  private runs: TextRun[] = [];
  private kind: TextBlock["kind"] = "paragraph";
  private marker: string | undefined;

  add(text: string, style: Style): void {
    const last = this.runs.at(-1);
    if (last?.url !== undefined && style.url !== undefined && last.url !== style.url && !/\s$/.test(last.text)) {
      // Two links that touch are lines of their own on the publisher's page, as in the National Archives' credits.
      last.text += /^\s/.test(text) ? "" : "\n";
    }
    const collapsed = text.replace(/[^\S\u00a0]+/g, " ");
    const words = last === undefined || /[ \n]$/.test(last.text) ? collapsed.replace(/^ /, "") : collapsed;
    if (words === "") {
      return;
    }
    if (last !== undefined && last.em === style.em && last.strong === style.strong && last.url === style.url) {
      last.text += words;
    } else {
      this.runs.push({ text: words, ...style });
    }
  }

  /** One break starts a new line; two in a row are how some feeds part their paragraphs. */
  breakLine(kind: TextBlock["kind"]): void {
    const last = this.runs.at(-1);
    if (last === undefined) {
      return;
    }
    if (/\n *$/.test(last.text)) {
      this.start(kind);
    } else {
      last.text = `${last.text.trimEnd()}\n`;
    }
  }

  /** Ends the block being gathered, if it has words, and starts one of this kind. */
  start(kind: TextBlock["kind"], marker?: string): void {
    const last = this.runs.at(-1);
    if (last !== undefined) {
      last.text = last.text.trimEnd();
    }
    const runs = this.runs.filter((run) => run.text !== "");
    if (runs.some((run) => run.text.trim() !== "")) {
      this.done.push(
        this.marker === undefined ? { kind: this.kind, runs } : { kind: this.kind, runs, marker: this.marker },
      );
      this.marker = undefined;
    }
    this.runs = [];
    this.kind = kind;
    this.marker = marker ?? (kind === "item" ? this.marker : undefined);
  }
}

function link(element: Element, pageUrl: string): string | undefined {
  const href = attribute(element, "href")?.trim();
  if (href === undefined || href.startsWith("#") || !URL.canParse(href, pageUrl)) {
    return undefined;
  }
  const url = new URL(href, pageUrl);
  return ["https:", "http:", "mailto:"].includes(url.protocol) ? url.toString() : undefined;
}

/** WordPress's older frame, and EFF's, have the caption in a paragraph of its own. */
function isCaption(element: Element): boolean {
  return element.tagName === "p" && /\bcaption-text\b/.test(attribute(element, "class") ?? "");
}

/** Skips a picture, its caption and its frame, unless they hold something else that would be lost unsaid. */
function skipPicture(element: Element): void {
  const tags = [element, ...tagsIn(element)].filter((inside) => !isCaption(inside)).map((inside) => inside.tagName);
  const other = tags.find((tag) => storyParts.has(tag) || /^(iframe|video|audio|object|embed|script)$/.test(tag));
  if (other !== undefined) {
    throw new NotWhole(`<${other}> in <${element.tagName}>`);
  }
  if (
    element.tagName === "figure" &&
    !tags.some((tag) => tag === "img" || tag === "svg") &&
    textOf(element).trim() !== ""
  ) {
    throw new NotWhole(`<${element.tagName}> without a picture`);
  }
}

/** Skips a menu or a button, unless it was left open and holds the story that comes after it. */
function skipBeside(element: Element): void {
  const isMenu = element.tagName === "nav";
  const part = tagsIn(element).find(({ tagName }) => storyParts.has(tagName) && !(isMenu && menuParts.has(tagName)));
  if (part !== undefined) {
    throw new NotWhole(`<${part.tagName}> in <${element.tagName}>`);
  }
}

/** A raised or lowered figure, with the address it links to, such as a footnote's. */
function addSmall(blocks: Blocks, element: Element, style: Style, pageUrl: string): void {
  const urls = tagsIn(element).flatMap((inside) => (inside.tagName === "a" ? (link(inside, pageUrl) ?? []) : []));
  if (urls.length > 1) {
    throw new NotWhole(`${urls.length} links in <${element.tagName}>`);
  }
  blocks.add(
    small(element, element.tagName === "sup" ? raised : lowered),
    urls[0] ? { ...style, url: urls[0] } : style,
  );
}

type Place = { block: "paragraph" | "quote"; style: Style; inItem: boolean };

function convert(nodes: readonly Node[], pageUrl: string): TextBlock[] {
  const blocks = new Blocks();

  function walkList(list: Element, place: Place): void {
    if (place.inItem) {
      throw new NotWhole("a list within a list");
    }
    let number = Number(attribute(list, "start") ?? 1);
    for (const child of list.childNodes) {
      if (!isElement(child)) {
        if (textOf(child).trim() !== "") {
          throw new NotWhole(`text between the items of <${list.tagName}>`);
        }
        continue;
      }
      if (child.tagName !== "li") {
        throw new NotWhole(`<${child.tagName}> in <${list.tagName}>`);
      }
      blocks.start("item", list.tagName === "ol" ? `${number}.` : "•");
      number += 1;
      walk(child.childNodes, { ...place, inItem: true });
    }
    blocks.start(place.block);
  }

  function walkElement(element: Element, place: Place): void {
    const { tagName: tag, childNodes } = element;
    const container = place.inItem ? "item" : place.block;
    if (element.namespaceURI !== html.NS.HTML && tag !== "svg") {
      throw new NotWhole(`<${tag}>`);
    }
    const classes = attribute(element, "class") ?? "";
    if (embed.test(classes)) {
      throw new NotWhole("an embedded post");
    }
    if (attribute(element, "hidden") !== undefined || besideNasaStory.test(classes)) {
      return;
    }
    if (besideTheStory.has(tag)) {
      skipBeside(element);
      return;
    }
    if (pictures.has(tag) || captioned.test(classes)) {
      skipPicture(element);
    } else if (nasaBlock.test(classes)) {
      throw new NotWhole("a part of a NASA page this doesn't know");
    } else if (tag === "hr") {
      blocks.start(container);
    } else if (tag === "br") {
      blocks.breakLine(container);
    } else if (tag === "sup" || tag === "sub") {
      addSmall(blocks, element, place.style, pageUrl);
    } else if (inline.has(tag) || alsoInline.has(tag)) {
      const url = tag === "a" ? link(element, pageUrl) : place.style.url;
      const style: Style = {
        ...place.style,
        ...(emphasised.has(tag) ? { em: true } : {}),
        ...(strong.has(tag) ? { strong: true } : {}),
        ...(url === undefined ? {} : { url }),
      };
      const quoted = tag === "q";
      blocks.add(quoted ? "“" : "", place.style);
      walk(childNodes, { ...place, style });
      blocks.add(quoted ? "”" : "", place.style);
    } else if (headings.has(tag)) {
      blocks.start("heading");
      walk(childNodes, place);
      blocks.start(container);
    } else if (tag === "blockquote" || pullQuote.test(classes)) {
      blocks.start("quote");
      walk(childNodes, { ...place, block: "quote", inItem: false });
      blocks.start(container);
    } else if (tag === "noscript" && onlyPictures.test(textOf(element))) {
      return;
    } else if (containers.has(tag)) {
      if (tag !== "p" && childNodes.length === 0 && element.attrs.some(({ name }) => name.startsWith("data-"))) {
        throw new NotWhole("an empty box that a script would fill");
      }
      blocks.start(container);
      walk(childNodes, place);
      blocks.start(container);
    } else if (tag === "ul" || tag === "ol") {
      walkList(element, place);
    } else {
      throw new NotWhole(`<${tag}>`);
    }
  }

  function walk(children: readonly Node[], place: Place): void {
    for (const child of children) {
      if (child.nodeName === "#text") {
        blocks.add(textOf(child), place.style);
      } else if (isElement(child)) {
        walkElement(child, place);
      }
    }
  }

  walk(nodes, { block: "paragraph", style: {}, inItem: false });
  blocks.start("paragraph");
  return blocks.done;
}

function wordsOf(block: TextBlock): string {
  return block.runs.map((run) => run.text).join("");
}

/** The words end in the middle of a sentence, or say that the rest is behind a link, as some transcripts do. */
const moreElsewhere = /,$|\bat (?:the )?link[.\]}]$/i;

export function stopsShort(blocks: readonly TextBlock[]): boolean {
  const last = blocks.at(-1);
  return last !== undefined && moreElsewhere.test(wordsOf(last));
}

/**
 * The story in the feed's HTML as plain blocks, in the publisher's words and order, with its links (spec 014,
 * items 3 and 6). Null when it isn't whole: the feed cut it short, or it holds a table, a video, a script or
 * anything else the paper can't show. Pictures are left out, and the paper says so.
 */
export function wholeText(storyHtml: string, pageUrl: string): TextBlock[] | null {
  let blocks: TextBlock[];
  try {
    const { childNodes } = parseFragment(withoutNul(storyHtml));
    if (isTooDeep(childNodes)) {
      return null;
    }
    blocks = convert(childNodes, pageUrl);
  } catch (error) {
    if (error instanceof NotWhole) {
      return null;
    }
    throw error;
  }
  blocks = blocks.filter((block) => block.kind !== "heading" || !pictureFile.test(wordsOf(block)));
  const last = blocks.at(-1);
  const whole = last !== undefined && feedFooter.test(wordsOf(last)) ? blocks.slice(0, -1) : blocks;
  const end = whole.at(-1);
  return end === undefined || truncationMark.test(wordsOf(end)) ? null : whole;
}
