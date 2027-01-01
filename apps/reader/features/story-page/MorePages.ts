/** "Page 1 of 3", and what leads to the next one, in the languages of the news sites we suggest. */
const nextPage =
  /\b(?:page|pagina|seite|sayfa) ?1 ?(?:\/|of|van|von) ?\d|^(?:next page|continue(?:d)? on (?:the )?next page|volgende pagina|(?:zur )?nächsten? seite|sonraki sayfa)\b/iu;

export function namesNextPage(line: string): boolean {
  return nextPage.test(line.trim());
}

/** What the address of a second page adds to that of the first: "/2", "-2", "/page/2" or "?page=2". */
const added = /^(?:[/_,-]|\/(?:page|pagina|seite|sayfa)[/-]|\?(?:page|pagina|seite|sayfa|part|pg)=)([2-9]|1\d)$/i;

const endsInNumber = /\d(?:\/|\.\w+)?$/;

function withoutEnd(address: string): string {
  return address.replace(/\/$/, "").replace(/\.(?:s?html?|php|aspx?)(?=$|\?)/i, "");
}

/** Whether one of these links leads to the second page of the story at `url`. */
export function hasNextPage(links: readonly string[], url: string): boolean {
  const { origin, pathname } = new URL(url);
  const first = withoutEnd(origin + pathname);
  const name = first.slice(first.lastIndexOf("/") + 1);
  const near = new Set(
    links.filter((link) => endsInNumber.test(link) && (link.startsWith("?") || link.includes(name))),
  );
  return [...near].some((link) => {
    if (!URL.canParse(link, url)) {
      return false;
    }
    const { origin: host, pathname: path, search } = new URL(link, url);
    const address = withoutEnd(host + path) + search;
    return address.startsWith(first) && added.test(address.slice(first.length));
  });
}
