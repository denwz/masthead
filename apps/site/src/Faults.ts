import { type DefaultTreeAdapterTypes, parse } from "parse5";

import { fileAt, gapsIn, pages } from "./Pages.ts";

/** Every element a page may use, with its attributes. Anything else, such as a script or a style, is a fault. */
const allowed: Record<string, string[]> = {
  html: ["lang"],
  body: ["class"],
  header: [],
  main: [],
  footer: [],
  nav: ["aria-label"],
  p: ["class"],
  span: [],
  h1: ["class"],
  h2: ["id"],
  h3: ["id"],
  ul: [],
  ol: [],
  li: [],
  a: ["href", "aria-current"],
  strong: [],
  em: [],
  mark: [],
  figure: ["class"],
  picture: [],
  source: ["srcset", "media"],
  img: ["src", "alt", "width", "height"],
  figcaption: [],
};

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

const isElement = (node: Node): node is Element => "tagName" in node;

function* nodesIn(parent: Node): Generator<Node> {
  if (!("childNodes" in parent)) return;
  for (const node of parent.childNodes) {
    // The head is the page's own, from Pages.ts; a text can't add to it.
    if (isElement(node) && node.tagName === "head") continue;
    yield node;
    yield* nodesIn(node);
  }
}

const elementsIn = (parent: Node): Element[] => [...nodesIn(parent)].filter(isElement);

function textOf(parent: Node): string {
  return [...nodesIn(parent)].map((node) => (node.nodeName === "#text" && "value" in node ? node.value : "")).join("");
}

function markupFaults(document: Node): string[] {
  const faults: string[] = [];
  for (const node of nodesIn(document)) {
    if (node.nodeName === "#comment") faults.push("a comment");
    if (!isElement(node)) continue;
    const attributes = allowed[node.tagName];
    if (!attributes) {
      faults.push(`<${node.tagName}> isn't allowed`);
      continue;
    }
    for (const { name, value } of node.attrs) {
      if (!attributes.includes(name)) faults.push(`${name}="${value}" isn't allowed`);
    }
    if (node.tagName === "img") {
      for (const needed of ["src", "alt"]) {
        if (!node.attrs.some(({ name, value }) => name === needed && value.trim() !== "")) {
          faults.push(`a picture without ${needed}`);
        }
      }
    }
  }
  return faults;
}

function structureFaults(document: Node, text: string): string[] {
  const faults: string[] = [];
  const dateline = text.split("\n", 1)[0] ?? "";
  if (dateline.trim() === "" || /[<>]/.test(dateline)) faults.push("the first line isn't a date line");

  let previous = 0;
  for (const heading of elementsIn(document)) {
    if (!/^h[1-3]$/.test(heading.tagName)) continue;
    const { tagName } = heading;
    if (textOf(heading).trim() === "") faults.push(`<${tagName}> is empty`);
    const level = Number(tagName[1]);
    if (level === 1 && previous > 0) faults.push("more than one title heading");
    if (level > previous + 1 && previous > 0) faults.push(`<${tagName}> skips a heading level`);
    if (level > 1 && previous === 0) faults.push(`<${tagName}> comes before the title heading`);
    previous = level;
  }
  if (previous === 0) faults.push("no title heading");

  const main = elementsIn(document).find(({ tagName }) => tagName === "main");
  const paragraphs = main ? elementsIn(main).filter(({ tagName }) => tagName === "p") : [];
  if (paragraphs.every((paragraph) => textOf(paragraph).trim() === "")) faults.push("no text under the title");
  return faults;
}

const bracket = /[[\]]/;

function gapFaults(document: Node, text: string): string[] {
  const gaps = gapsIn(text);
  const rest = gaps.reduce((left, gap) => left.replace(gap, ""), text);
  if (bracket.test(rest)) return [...gaps, "a square bracket without its pair"];
  // A gap can also be written with character references, such as &#91;, which only show once the page is parsed.
  return gaps.length === 0 && bracket.test(textOf(document)) ? ["a square bracket written as a code"] : gaps;
}

/** Why a site made of these files may not be published: `texts` are the pages' own, `others` the files beside them. */
export function faultsOf(
  files: Map<string, string | Uint8Array>,
  texts: Map<string, string>,
  others: string[],
): string[] {
  const documents = new Map(pages.map(({ file }) => [file, parse(String(files.get(file)))]));
  const shown = new Set<string>();

  /** Whether an address on this site, such as /privacy or #end, leads somewhere. */
  const answers = (address: string, page: string): boolean => {
    const [place = "", part] = address.split("#", 2);
    const isLocal = place === "" || /^\/(?!\/)/.test(place);
    const file = place === "" ? page : fileAt(place);
    if (!isLocal || !files.has(file)) return false;
    shown.add(file);
    const document = documents.get(file);
    const ids = document ? elementsIn(document).flatMap(({ attrs }) => attrs.filter(({ name }) => name === "id")) : [];
    return part === undefined || ids.some(({ value }) => value === part);
  };

  const addressFaults = (document: Node, page: string): string[] =>
    elementsIn(document).flatMap(({ attrs }) =>
      attrs
        .filter(({ name, value }) => {
          if (name === "src" || name === "srcset") return !answers(value, page);
          return name === "href" && !/^(?:https:\/\/|mailto:)./.test(value) && !answers(value, page);
        })
        .map(({ value }) => `nothing at ${value}`),
    );

  const pageFaults = [...documents].flatMap(([page, document]) => {
    const text = texts.get(page) ?? "";
    const found = [
      ...gapFaults(document, text),
      ...markupFaults(document),
      ...structureFaults(document, text),
      ...addressFaults(document, page),
    ];
    return [...new Set(found)].map((fault) => `${page}: ${fault}`);
  });
  const strays = others.filter((file) => !/\.(?:png|webp)$/.test(file) || !shown.has(file));
  return [...pageFaults, ...strays.map((file) => `${file}: neither a page's text nor a picture that a page shows`)];
}
