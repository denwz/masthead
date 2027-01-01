import { isDeclined } from "@slowpaper/core";

/**
 * Publishers who ask that their visit counter runs with their text (docs/specs/024-read-it-here.md, item 6). The page
 * names its counter's script, which the app doesn't run; the same address with ".gif" is the picture that the
 * publisher gives to sites that print its stories.
 */
const counters = [
  { site: "theconversation.com", script: /https:\/\/counter\.theconversation\.com\/content\/\d{1,12}\/count\b/ },
];

/** Whether the publisher of this page asks for its counter, and its address if the page names it. */
export function counterOn(html: string, url: string): { isAsked: boolean; address: string | null } {
  const counter = counters.find(({ site }) => isDeclined(url, [site]));
  const script = counter?.script.exec(html)?.[0];
  return { isAsked: counter !== undefined, address: script === undefined ? null : `${script}.gif` };
}
