import { isDeclined, type Licence } from "@slowpaper/core";

/** Publishers who name their text's licence in their terms for republishing, and not on the page of a story. */
const inTheirTerms = [{ site: "theconversation.com", licence: "https://creativecommons.org/licenses/by-nd/4.0/" }];

const creativeCommons = /^https?:\/\/creativecommons\.org\/licenses\/(by(?:-nc)?(?:-nd|-sa)?)\/(\d\.\d)(?:\/|$)/i;
const publicDomain = /^https?:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0(?:\/|$)/i;
const openGovernment =
  /^https?:\/\/www\.nationalarchives\.gov\.uk\/doc\/open-government-licence\/version\/(\d)(?:\/|$)/i;

function licenceAt(address: string): Licence | null {
  const url = address.trim().replace(/^http:/i, "https:");
  const [, terms, version] = creativeCommons.exec(url) ?? [];
  if (terms !== undefined) {
    return { name: `CC ${terms.toUpperCase()} ${version}`, url };
  }
  if (publicDomain.test(url)) {
    return { name: "CC0 1.0", url };
  }
  const government = openGovernment.exec(url)?.[1];
  return government === undefined ? null : { name: `Open Government Licence v${government}.0`, url };
}

/**
 * The licence of a story's text, when its page names one we know, or its publisher's terms do
 * (docs/specs/024-read-it-here.md, item 5). Null when the page names several.
 */
export function licenceOn(named: readonly string[], url: string): Licence | null {
  const terms = inTheirTerms.find(({ site }) => isDeclined(url, [site]));
  const [licence, ...others] = (terms === undefined ? named : [terms.licence]).map(licenceAt);
  return licence === undefined || others.some((other) => other?.name !== licence?.name) ? null : licence;
}
