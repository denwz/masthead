import { checked, fail, flag, listAt, number, objectAt, text } from "./Parse.ts";

/** Where the lists are published, beside the story pool. */
export const siteListsPath = "papers/site-lists.json";
export const siteListsVersion = 1;

/** A news site we suggest, as its row shows it (docs/specs/022-news-from-your-country.md, items 2 and 9). */
export type SuggestedSite = {
  /** The feed's address. */
  url: string;
  name: string;
  /**
   * Who publishes it, written the same for each of a publisher's sites, and as in `sourceNames` when it is there too:
   * BBC News and BBC Scotland are one (item 7).
   */
  publisher: string;
  /** A language tag, such as "tr". */
  language: string;
  /** One neutral line, such as "Public broadcaster". */
  about: string;
  /** Whether it stands under "Small and independent", where a site may be quiet for days (item 13). */
  small: boolean;
  /** Whether its tick is there when the reader opens the list. */
  ticked: boolean;
  /** The day we read its terms, "YYYY-MM-DD". */
  termsRead: string;
};

/** The sites we suggest for each country, by its two-letter code. A country that isn't in it has no list yet. */
export type SiteLists = { version: typeof siteListsVersion; countries: Record<string, readonly SuggestedSite[]> };

/** The lists as published, with the name that the pool gives for what they hold (`StoryPool.siteLists`). */
export type PublishedSiteLists = SiteLists & { name: string };

export type ParsedSiteLists = { ok: true; lists: PublishedSiteLists } | { ok: false; reason: string };

function parseSite(value: unknown, path: string): SuggestedSite {
  const fields = objectAt(value, path);
  return {
    url: text(fields, "url", path),
    name: text(fields, "name", path),
    publisher: text(fields, "publisher", path),
    language: text(fields, "language", path),
    about: text(fields, "about", path),
    small: flag(fields, "small", path),
    ticked: flag(fields, "ticked", path),
    termsRead: text(fields, "termsRead", path),
  };
}

/** Reads the lists; anything that does not fit is refused with the reason. */
export function parseSiteLists(json: unknown): ParsedSiteLists {
  const result = checked((): PublishedSiteLists => {
    const fields = objectAt(json, "lists");
    if (number(fields, "version", "lists") !== siteListsVersion) {
      fail("lists.version", `is not ${siteListsVersion}`);
    }
    const countries = Object.entries(objectAt(fields.countries, "lists.countries")).map(([code, sites]) => {
      const path = `lists.countries.${code}`;
      return [code, listAt(sites, path).map((site, index) => parseSite(site, `${path}[${index}]`))] as const;
    });
    return { version: siteListsVersion, name: text(fields, "name", "lists"), countries: Object.fromEntries(countries) };
  });
  return result.ok ? { ok: true, lists: result.value } : result;
}
