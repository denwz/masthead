import type { Fact } from "@slowpaper/core";

import { supportAddress } from "../about/AboutWords";

/** The words around the fact of the day (docs/specs/023-the-back-page.md). The facts are in Facts.ts. */

export const didYouKnow = "Did you know";
export const writtenByLine = "Written by Claude, an AI, from this page:";
export const somethingWrong = "Something wrong?";
export const noMailApp = `This device has no mail app set up. Our address is ${supportAddress}.`;

export function reasonLine({ day }: Fact): string {
  return day === undefined ? "For everybody, today" : "Because of today’s date";
}

/** The email about a fact, with its title as the subject. */
export function reportUrl({ title }: Fact): string {
  return `mailto:${supportAddress}?subject=${encodeURIComponent(`${didYouKnow}: ${title}`)}`;
}
