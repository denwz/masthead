/**
 * The country in a locale such as "en_NL" or "zh-Hans_CN@calendar=gregorian". A region that the reader set apart from
 * the language's own stands behind "rg": "en_GB@rg=nlzzzz" is the Netherlands.
 */
export function regionOf(locale: string): string | null {
  const [name = "", details = ""] = locale.split("@");
  const region = /(?:^|;)rg=([a-z]{2})zzzz/i.exec(details)?.[1] ?? /[-_]([A-Z]{2})(?:[-_.]|$)/.exec(name)?.[1];
  return region?.toUpperCase() ?? null;
}
