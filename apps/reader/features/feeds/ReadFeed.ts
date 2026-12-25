import { attributesOf, MarkupError, parseXml, type XmlElement } from "./Markup";

/** One story in a feed, in the same shape whatever the feed's format. Values are as the feed gave them. */
export type FeedItem = {
  guid?: string | undefined;
  link?: string | undefined;
  title?: string | undefined;
  summaryHtml?: string | undefined;
  contentHtml?: string | undefined;
  authors: string[];
  published?: string | undefined;
  images: FeedImage[];
};

export type FeedImage = { url: string; width?: number | undefined };

export type ParsedFeed = { title: string | null; language: string | null; items: FeedItem[] };

export class NotAFeedError extends Error {
  override name = "NotAFeedError";
}

function all(parent: XmlElement, name: string): XmlElement[] {
  return parent.children.filter((child) => child.name === name);
}

function textOf(parent: XmlElement, name: string): string | undefined {
  const text = all(parent, name)[0]?.text.trim();
  return text === "" ? undefined : text;
}

/** An Atom text: escaped HTML and plain text come as text, XHTML as elements. */
function atomText(entry: XmlElement, name: string): string | undefined {
  const element = all(entry, name)[0];
  if (element === undefined) {
    return undefined;
  }
  return attributesOf(element.attributes).type === "xhtml" ? element.inside() : element.text;
}

function width(value: string | undefined): number | undefined {
  const pixels = Number.parseInt(value ?? "", 10);
  return pixels > 0 ? pixels : undefined;
}

function mediaImages(item: XmlElement): FeedImage[] {
  const holders = [item, ...all(item, "media:group")];
  const contents = holders
    .flatMap((holder) => all(holder, "media:content"))
    .map((content) => attributesOf(content.attributes))
    .filter(({ medium, type }) => (medium === undefined ? (type?.startsWith("image/") ?? true) : medium === "image"));
  const thumbnails = holders.flatMap((holder) => all(holder, "media:thumbnail"));
  return [...contents, ...thumbnails.map((thumbnail) => attributesOf(thumbnail.attributes))].flatMap((image) =>
    image.url === undefined ? [] : [{ url: image.url, width: width(image.width) }],
  );
}

/** Files that belong to a story, where they are pictures: RSS calls the address `url`, Atom `href`. */
function attachedImages(files: ReturnType<typeof attributesOf>[], address: "url" | "href"): FeedImage[] {
  return files.flatMap((file) => {
    const url = file[address];
    return url !== undefined && file.type?.startsWith("image/") ? [{ url }] : [];
  });
}

/** "desk@courier.example (Ida Pell)" is how RSS writes a name; an address alone is no name. */
function authorName(author: string): string {
  return /\(([^()]+)\)\s*$/.exec(author)?.[1] ?? author;
}

/** An RSS item, also in the older RSS 1.0, whose items stand beside the channel. */
function rssItem(item: XmlElement): FeedItem {
  const guid = textOf(item, "guid");
  return {
    guid,
    link: textOf(item, "link") ?? guid,
    title: textOf(item, "title"),
    summaryHtml: textOf(item, "description"),
    contentHtml: textOf(item, "content:encoded"),
    authors: [...all(item, "author"), ...all(item, "dc:creator")].map((author) => authorName(author.text)),
    published: textOf(item, "pubDate") ?? textOf(item, "dc:date"),
    images: [
      ...mediaImages(item),
      ...attachedImages(
        all(item, "enclosure").map((enclosure) => attributesOf(enclosure.attributes)),
        "url",
      ),
    ],
  };
}

function atomEntry(entry: XmlElement): FeedItem {
  const links = all(entry, "link").map((link) => attributesOf(link.attributes));
  const page = links.find(({ rel }) => rel === undefined || rel === "alternate");
  const enclosures = links.filter(({ rel }) => rel === "enclosure");
  return {
    guid: textOf(entry, "id"),
    link: page?.href,
    title: atomText(entry, "title"),
    summaryHtml: atomText(entry, "summary"),
    contentHtml: atomText(entry, "content"),
    authors: all(entry, "author").map((author) => textOf(author, "name") ?? ""),
    published: textOf(entry, "published") ?? textOf(entry, "updated"),
    images: [...mediaImages(entry), ...attachedImages(enclosures, "href")],
  };
}

type Fields = Partial<Record<string, unknown>>;

function fieldsOf(value: unknown): Fields {
  return typeof value === "object" && value !== null ? value : {};
}

function string(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function list(value: unknown): Fields[] {
  return Array.isArray(value) ? value.map(fieldsOf) : [];
}

function jsonFeed(body: string): ParsedFeed {
  let feed: Fields;
  try {
    feed = fieldsOf(JSON.parse(body));
  } catch (cause) {
    throw new NotAFeedError("The document looks like JSON but isn't", { cause });
  }
  if (!string(feed.version)?.startsWith("https://jsonfeed.org/")) {
    throw new NotAFeedError("The document is JSON, but not a JSON Feed");
  }
  return {
    title: string(feed.title) ?? null,
    language: string(feed.language) ?? null,
    items: list(feed.items).map((item) => ({
      guid: string(item.id),
      link: string(item.url),
      title: string(item.title),
      summaryHtml: string(item.summary),
      contentHtml: string(item.content_html) ?? string(item.content_text),
      authors: list(item.authors).map((author) => string(author.name) ?? ""),
      published: string(item.date_published) ?? string(item.date_modified),
      images: typeof item.image === "string" ? [{ url: item.image }] : [],
    })),
  };
}

function xmlFeed(body: string): ParsedFeed {
  let root: XmlElement;
  try {
    root = parseXml(body);
  } catch (cause) {
    if (cause instanceof MarkupError) {
      throw new NotAFeedError(cause.message, { cause });
    }
    throw cause;
  }
  if (root.name === "feed") {
    return {
      title: atomText(root, "title") ?? null,
      language: attributesOf(root.attributes)["xml:lang"] ?? null,
      items: all(root, "entry").map(atomEntry),
    };
  }
  const channel = all(root, "channel")[0];
  if (channel === undefined || (root.name !== "rss" && root.name !== "rdf:RDF")) {
    throw new NotAFeedError(`The document is <${root.name}>, not a feed`);
  }
  return {
    title: textOf(channel, "title") ?? null,
    language: textOf(channel, "language") ?? textOf(channel, "dc:language") ?? null,
    items: [...all(channel, "item"), ...all(root, "item")].map(rssItem),
  };
}

/** A feed in RSS, Atom or JSON Feed. Throws `NotAFeedError` when the document is something else, or broken. */
export function readFeed(body: string): ParsedFeed {
  return /^\s*\{/.test(body) ? jsonFeed(body) : xmlFeed(body);
}
