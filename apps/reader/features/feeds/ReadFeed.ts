import { attributesOf, MarkupError, parseXml, type XmlElement } from "./Markup";
import { pauses } from "./Pauses";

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

/** Many more stories than are taken from a feed (`mostFeedStories`), because not every feed has its newest first. */
const mostItems = 1_000;

const mostFiles = 50;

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

const cdataStart = "<![CDATA[";
const cdataEnd = "]]>";

/** Some feeds escape a whole CDATA section, so that its marks arrive as part of the text. */
function withoutCdataMarks(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith(cdataStart)) {
    return text;
  }
  const end = trimmed.indexOf(cdataEnd);
  if (end === -1) {
    return trimmed.slice(cdataStart.length);
  }
  return end + cdataEnd.length === trimmed.length ? trimmed.slice(cdataStart.length, end) : text;
}

/** An Atom text: escaped HTML and plain text come as text, XHTML as elements. */
function atomText(entry: XmlElement, name: string): string | undefined {
  const element = all(entry, name)[0];
  if (element === undefined) {
    return undefined;
  }
  return attributesOf(element.attributes).type === "xhtml" ? element.inside() : withoutCdataMarks(element.text);
}

function width(value: string | undefined): number | undefined {
  const pixels = Number.parseInt(value ?? "", 10);
  return pixels > 0 ? pixels : undefined;
}

/** The attributes of the elements that name a story's files, links or pictures, for no more than one has reason to have. */
function filesIn(parent: XmlElement, name: string): ReturnType<typeof attributesOf>[] {
  return all(parent, name)
    .slice(0, mostFiles)
    .map((element) => attributesOf(element.attributes));
}

function mediaImages(item: XmlElement): FeedImage[] {
  const holders = [item, ...all(item, "media:group").slice(0, mostFiles)];
  const contents = holders
    .flatMap((holder) => filesIn(holder, "media:content"))
    .filter(({ medium, type }) => (medium === undefined ? (type?.startsWith("image/") ?? true) : medium === "image"));
  const thumbnails = holders.flatMap((holder) => filesIn(holder, "media:thumbnail"));
  return [...contents, ...thumbnails].flatMap((image) =>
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
    images: [...mediaImages(item), ...attachedImages(filesIn(item, "enclosure"), "url")],
  };
}

/** When a story appeared or, without that, changed: in Atom, in the older Atom 0.3, or in Dublin Core. */
function atomDate(entry: XmlElement): string | undefined {
  return ["published", "updated", "issued", "modified", "dc:date"]
    .map((name) => textOf(entry, name))
    .find((date) => date !== undefined);
}

function atomEntry(entry: XmlElement): FeedItem {
  const links = filesIn(entry, "link");
  const page = links.find(({ rel }) => rel === undefined || rel === "alternate");
  const enclosures = links.filter(({ rel }) => rel === "enclosure");
  return {
    guid: textOf(entry, "id"),
    link: page?.href,
    title: atomText(entry, "title"),
    summaryHtml: atomText(entry, "summary"),
    contentHtml: atomText(entry, "content"),
    authors: all(entry, "author").map((author) => textOf(author, "name") ?? ""),
    published: atomDate(entry),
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
  return Array.isArray(value) ? value.slice(0, mostItems).map(fieldsOf) : [];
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

/** Each story as `read` finds it, for no more of them than a feed has reason to hold. */
async function storiesIn(elements: XmlElement[], read: (element: XmlElement) => FeedItem): Promise<FeedItem[]> {
  const items: FeedItem[] = [];
  const pause = pauses();
  for (const element of elements.slice(0, mostItems)) {
    if (pause.isDue()) {
      await pause.take();
    }
    items.push(read(element));
  }
  return items;
}

async function xmlFeed(body: string): Promise<ParsedFeed> {
  let root: XmlElement;
  try {
    root = await parseXml(body);
  } catch (cause) {
    if (cause instanceof MarkupError) {
      throw new NotAFeedError(cause.message, { cause });
    }
    throw cause;
  }
  if (root.name === "feed") {
    return {
      title: atomText(root, "title") ?? null,
      language: attributesOf(root.attributes)["xml:lang"] ?? textOf(root, "dc:language") ?? null,
      items: await storiesIn(all(root, "entry"), atomEntry),
    };
  }
  const channel = all(root, "channel")[0];
  if (channel === undefined || (root.name !== "rss" && root.name !== "rdf:RDF")) {
    throw new NotAFeedError(`The document is <${root.name}>, not a feed`);
  }
  return {
    title: textOf(channel, "title") ?? null,
    language: textOf(channel, "language") ?? textOf(channel, "dc:language") ?? null,
    items: await storiesIn([...all(channel, "item"), ...all(root, "item")], rssItem),
  };
}

/**
 * A feed in RSS, Atom or JSON Feed, read in pieces short enough for taps to come between. Fails with `NotAFeedError`
 * when the document is something else, or broken.
 */
export async function readFeed(body: string): Promise<ParsedFeed> {
  return /^\s*\{/.test(body) ? jsonFeed(body) : xmlFeed(body);
}
