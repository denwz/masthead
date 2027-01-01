import { decodeHTML } from "entities/decode";

import { attributesOf, markup } from "../feeds/Markup";
import { pauses } from "../feeds/Pauses";
import { lettersOf } from "./Outline";

function names(list: string): Set<string> {
  return new Set(list.split(" "));
}

/** Elements that never hold anything, so they have no end tag. */
const empty = names("area base br col embed hr img input link meta param source track wbr");
/** Never part of a story, with all inside them. */
const leftOut = names("instaread-player nav noscript script select style svg template textarea title");
/** Never part of a story either, but their words can say that the story goes on behind them. */
const asks = names("button form");
/** The page around the story: their own tags say nothing, and many pages leave out the end of one. */
const frame = names("body head html");
/** An element that begins while a paragraph is open ends it, as in a browser. */
const endsParagraph = names(
  "address article aside blockquote details div dl fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header " +
    "hr main menu nav ol p pre section table ul",
);
/** Where such an ended paragraph can't be: these stand between it and what begins. */
const holdsParagraphs = names("blockquote button div figure li section td th");
/** An element that ends an open one of the first names, unless one of the second stands between them. */
const endsOpen: Partial<Record<string, [Set<string>, Set<string>]>> = {
  dd: [names("dd dt"), names("dl")],
  dt: [names("dd dt"), names("dl")],
  li: [names("li"), names("ol ul")],
  td: [names("td th"), names("table tr")],
  th: [names("td th"), names("table tr")],
  tr: [names("tr"), names("table")],
};
/** Where a page says something about itself, and its links. */
const noted = names("a link meta script");
/** Beside these words, a licence is that of an icon or a picture. */
const allReserved =
  /allrightsreserved|allerechtenvoorbehouden|allerechtevorbehalten|tousdroitsréservés|tümhaklar[ıi]sakl[ıi]d[ıi]r/;
/** A footer inside one of these is that part's, and not the page's. */
const partOfPage = names("article aside figure main");
const isLicence = /(?:^|\s)license(?:\s|$)/i;
/** A question that opens its answer is a button inside a heading, and part of the story. */
const heading = /^h[1-6]$/;
/** The attributes that finding and printing a story takes. */
const usefulAttributes = names(
  "alt class content datatable hidden href id itemprop name property rel role src start style summary type",
);
/** Another page inside this one, such as a video or a chart. The paper can't show it, so it may not go unnoticed. */
const pageInside = names("audio canvas iframe object video");
/** A drawing with this many words in it is a chart, and not a sign or a logo. */
const fewestWordsInChart = 3;
/** A script's own player, or an empty box where a script puts one. */
const playerName = /-player$/;
const playerBox = /(?:^|[\s_-])(?:brightcove|jwplayer|video-(?:block|js|player))/i;
/**
 * More than any story's page holds: the largest of 67 had 3,900 elements, 30 inside each other, and 90,000 characters
 * of text. Finding a story can't be cut in pieces, so a page past this would hold the phone up.
 */
const mostElements = 6_000;
const deepestElement = 40;
const mostCharacters = 150_000;
export const pageInsideClass = "slowpaper-page-inside";
export const asksClass = "slowpaper-asks";

export type TidyPage = {
  html: string;
  /** The attributes of the page's `<meta>` and `<link>` tags. */
  notes: Partial<Record<string, string>>[];
  /** What the page tells search engines, as JSON. */
  data: string[];
  /** Where all its links lead, also those of its menus. */
  links: string[];
  /** The addresses it gives as its licence, in its head or its last footer: one in a story can be a picture's. */
  licences: string[];
};

function isInPageFooter(open: readonly string[]): boolean {
  return open.includes("footer") && !open.some((name) => partOfPage.has(name));
}

function escaped(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function attributesIn(source: string): string {
  return Object.entries(attributesOf(source))
    .filter(([name]) => usefulAttributes.has(name))
    .map(([name, value = ""]) => ` ${name}="${escaped(value).replace(/"/g, "&quot;")}"`)
    .join("");
}

/**
 * A page as well-formed HTML, which is all that Readability's own small page model can read: every element ends,
 * where a browser would end it. Scripts, styles, forms and menus are left out. Nothing on the page is run or asked for.
 * Null when the page is too large to read.
 */
export async function tidyPage(html: string): Promise<TidyPage | null> {
  const pause = pauses();
  const tidy: string[] = ["<html><body>"];
  const open: string[] = [];
  const page: TidyPage = { html: "", notes: [], data: [], links: [], licences: [] };
  /** The page's footer, or the last of them: the others are of a picture's box or a comment. */
  let footer = { licences: [] as string[], text: "" };
  let dataFrom: number | null = null;
  let wordsInDrawing = 0;
  let elements = 0;
  let characters = 0;
  let skipped: { name: string; depth: number } | null = null;

  const closeFrom = (index: number): void => {
    for (const name of open.splice(index).reverse()) {
      tidy.push(`</${name}>`);
    }
  };
  const closeOpen = (ended: ReadonlySet<string>, between: ReadonlySet<string>): void => {
    const index = open.findLastIndex((name) => ended.has(name) || between.has(name));
    if (index !== -1 && ended.has(open[index] ?? "")) {
      closeFrom(index);
    }
  };

  for (const part of markup(html)) {
    if (pause.isDue()) {
      await pause.take();
    }
    if (part.kind === "text") {
      if (skipped === null) {
        const text = escaped(part.literal ? part.value : decodeHTML(part.value));
        characters += text.length;
        if (characters > mostCharacters) {
          return null;
        }
        tidy.push(text);
        footer.text += isInPageFooter(open) ? text : "";
      }
      continue;
    }
    const name = part.name.toLowerCase();
    if (dataFrom !== null) {
      page.data.push(html.slice(dataFrom, part.start));
      dataFrom = null;
    }
    if (!part.closing && noted.has(name) && page.notes.length + page.links.length < mostElements) {
      const attributes = attributesOf(part.attributes);
      if (isLicence.test(attributes.rel ?? "") && (name === "link" || isInPageFooter(open))) {
        (name === "link" ? page : footer).licences.push(attributes.href ?? "");
      }
      if (name === "script") {
        dataFrom = /\bld\+json\b/i.test(attributes.type ?? "") ? part.end : null;
      } else if (name === "a") {
        page.links.push(attributes.href ?? "");
      } else {
        page.notes.push(attributes);
      }
    }
    if (skipped?.name === "svg" && endsParagraph.has(name)) {
      // A browser leaves a drawing that was never finished as soon as the page goes on.
      skipped = null;
    }
    if (skipped !== null) {
      wordsInDrawing += skipped.name === "svg" && name === "text" && !part.closing ? 1 : 0;
      if (name === skipped.name && !part.selfClosing) {
        skipped.depth += part.closing ? -1 : 1;
        if (skipped.depth === 0) {
          if (wordsInDrawing >= fewestWordsInChart) {
            tidy.push(`<p class="${pageInsideClass}">chart</p>`);
          }
          skipped = null;
        }
      }
    } else if (frame.has(name) || !/^[a-z][a-z\d-]*$/.test(name)) {
      continue;
    } else if (part.closing) {
      const index = open.lastIndexOf(name);
      if (index !== -1) {
        closeFrom(index);
      }
    } else if (asks.has(name) && open.some((one) => heading.test(one))) {
      continue;
    } else if (leftOut.has(name)) {
      skipped = part.selfClosing ? null : { name, depth: 1 };
      wordsInDrawing = 0;
    } else if (
      pageInside.has(name) ||
      playerName.test(name) ||
      playerBox.test(attributesOf(part.attributes).class ?? "")
    ) {
      tidy.push(`<p class="${pageInsideClass}">${name}</p>`);
      skipped = part.selfClosing ? null : { name, depth: 1 };
    } else {
      if (endsParagraph.has(name)) {
        closeOpen(names("p"), holdsParagraphs);
      }
      const rule = endsOpen[name];
      if (rule !== undefined) {
        closeOpen(...rule);
      }
      elements += 1;
      if (open.length === deepestElement || elements > mostElements) {
        return null;
      }
      if (empty.has(name)) {
        tidy.push(`<${name}${attributesIn(part.attributes)}/>`);
      } else {
        tidy.push(asks.has(name) ? `<${name} class="${asksClass}">` : `<${name}${attributesIn(part.attributes)}>`);
        open.push(name);
        if (name === "footer" && isInPageFooter(open)) {
          footer = { licences: [], text: "" };
        }
      }
    }
  }
  closeFrom(0);
  tidy.push("</body></html>");
  const licences = allReserved.test(lettersOf(footer.text)) ? page.licences : [...page.licences, ...footer.licences];
  return { ...page, licences, html: tidy.join("") };
}
