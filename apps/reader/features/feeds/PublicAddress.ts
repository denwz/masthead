import { longestAddress } from "@slowpaper/core";

/** Names that only mean something inside a home or office network, or that a common router there answers to. */
const localNames = /(?:^|\.)(?:fritz\.box|local|localhost|localdomain|internal|intranet|private|home|lan|corp|arpa)$/;
/** The URL parser writes every form of an IPv4 address, such as 0x7f.1, as four numbers, and IPv6 in brackets. */
const numericAddress = /^[\d.]+$|^\[/;

/**
 * Whether a host is on the open internet, as far as its name tells. No news site lives at a bare number, so all
 * of those are refused: a feed must not make the phone ask the reader's router or printer for something.
 */
function isPublicHost(hostname: string): boolean {
  const name = hostname.replace(/\.+$/, "");
  return name.includes(".") && !numericAddress.test(name) && !localNames.test(name);
}

function parsed(given: string, base?: string): URL | null {
  const address = given.trim();
  if (address.length > longestAddress) {
    return null;
  }
  try {
    return new URL(address, base);
  } catch {
    return null;
  }
}

/** An address the phone may ask by itself: https, on the open internet, and without a name or password in it. */
export function fetchableUrl(address: string, base?: string): string | null {
  const url = parsed(address, base);
  const allowed =
    url !== null &&
    url.protocol === "https:" &&
    url.username === "" &&
    url.password === "" &&
    isPublicHost(url.hostname);
  if (!allowed) {
    return null;
  }
  url.hash = "";
  return url.toString();
}

/** Whether a page may open when the reader taps its story. Pages may still use http, as in our own sources. */
export function isPublicPage(address: string): boolean {
  const url = parsed(address);
  return url !== null && isPublicHost(url.hostname);
}

/** The same for a page or feed, where http becomes https: many sites still link or lead to their feed by http. */
export function askableUrl(address: string, base?: string): string | null {
  const url = parsed(address, base);
  return url === null ? null : fetchableUrl(url.toString().replace(/^http:/, "https:"));
}

/** What the reader typed as an address to ask: "nos.nl" is enough. */
export function typedUrl(typed: string): string | null {
  const address = typed.trim();
  return askableUrl(/^[a-z][a-z\d+.-]*:\/\//i.test(address) ? address : `https://${address}`);
}
