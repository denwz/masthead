import { decodeHTML } from "entities";
import { parseFeed, type MediaNs } from "feedsmith";

/** One feed entry, in the same shape whatever the feed's format. Values are as the feed gave them. */
export type FeedItem = {
  guid?: string;
  link?: string;
  title?: string;
  summaryHtml?: string;
  contentHtml?: string;
  authors: string[];
  published?: string;
  images: FeedImage[];
};

export type FeedImage = { url: string; width?: number };

export type ParsedFeed = {
  format: "rss" | "atom" | "rdf" | "json";
  items: FeedItem[];
};

export class FeedParseError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "FeedParseError";
  }
}

type Media = MediaNs.ItemOrFeed | undefined;

function isImage(type: string | undefined, medium: string | undefined): boolean {
  if (medium !== undefined) {
    return medium === "image";
  }
  return type === undefined || type.startsWith("image/");
}

function mediaImages(media: Media): FeedImage[] {
  if (media === undefined) {
    return [];
  }
  const contents = [...(media.contents ?? []), ...(media.groups ?? []).flatMap((group) => group.contents ?? [])];
  const candidates = [
    ...contents.filter((content) => isImage(content.type, content.medium)),
    ...(media.thumbnails ?? []),
  ];
  return candidates.flatMap((image) =>
    image.url === undefined
      ? []
      : [image.width === undefined ? { url: image.url } : { url: image.url, width: image.width }],
  );
}

function text(value: string | { value?: string } | undefined): string | undefined {
  return typeof value === "string" ? value : value?.value;
}

/** Atom titles and JSON Feed fields keep HTML entities that XML parsing leaves alone. */
function decoded(value: string | undefined): string | undefined {
  return value === undefined ? undefined : decodeHTML(value);
}

/** feedsmith types dates loosely; feeds give them as text. */
function dateText(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  return value instanceof Date ? value.toISOString() : undefined;
}

function definedAuthors(names: (string | undefined)[]): string[] {
  return names.filter((name): name is string => name !== undefined && name.trim() !== "");
}

export function parseFeedDocument(body: string): ParsedFeed {
  let parsed: ReturnType<typeof parseFeed>;
  try {
    parsed = parseFeed(body);
  } catch (error) {
    throw new FeedParseError(error instanceof Error ? error.message : "The document is not a feed.", { cause: error });
  }

  switch (parsed.format) {
    case "rss":
      return {
        format: "rss",
        items: (parsed.feed.items ?? []).map((item) => ({
          guid: text(item.guid),
          link: item.link,
          title: item.title,
          summaryHtml: item.description,
          contentHtml: item.content?.encoded,
          authors: definedAuthors([
            ...(item.authors ?? []).map((author) => (typeof author === "string" ? author : author.name)),
            ...(item.dc?.creators ?? []),
          ]),
          published: dateText(item.pubDate ?? item.dc?.dates?.[0]),
          images: [
            ...mediaImages(item.media),
            ...(item.enclosures ?? []).flatMap((enclosure) =>
              enclosure.url !== undefined && enclosure.type?.startsWith("image/") ? [{ url: enclosure.url }] : [],
            ),
          ],
        })),
      };
    case "atom":
      return {
        format: "atom",
        items: (parsed.feed.entries ?? []).map((entry) => {
          const links = entry.links ?? [];
          const page = links.find((link) => link.rel === undefined || link.rel === "alternate");
          return {
            guid: entry.id,
            link: page?.href,
            title: decoded(text(entry.title)),
            summaryHtml: text(entry.summary),
            contentHtml: text(entry.content),
            authors: definedAuthors((entry.authors ?? []).map((author) => author.name)),
            published: dateText(entry.published ?? entry.updated),
            images: [
              ...mediaImages(entry.media),
              ...links.flatMap((link) =>
                link.rel === "enclosure" && link.href !== undefined && link.type?.startsWith("image/")
                  ? [{ url: link.href }]
                  : [],
              ),
            ],
          };
        }),
      };
    case "rdf":
      return {
        format: "rdf",
        items: (parsed.feed.items ?? []).map((item) => ({
          guid: item.link,
          link: item.link,
          title: item.title,
          summaryHtml: item.description,
          contentHtml: item.content?.encoded,
          authors: definedAuthors(item.dc?.creators ?? []),
          published: dateText(item.dc?.dates?.[0]),
          images: mediaImages(item.media),
        })),
      };
    case "json":
      return {
        format: "json",
        items: (parsed.feed.items ?? []).map((item) => ({
          guid: item.id,
          link: item.url,
          title: decoded(item.title),
          summaryHtml: item.summary,
          contentHtml: item.content_html ?? item.content_text,
          authors: definedAuthors((item.authors ?? []).map((author) => author.name)),
          published: dateText(item.date_published ?? item.date_modified),
          images: item.image === undefined ? [] : [{ url: item.image }],
        })),
      };
  }
}
