import type { Fact } from "@slowpaper/core";

import { supportAddress } from "../about/AboutWords";

/** The words around the fact of the day (docs/specs/023-the-back-page.md). The facts are in Facts.ts. */

export const didYouKnow = "Did you know";
export const writtenByLine = "Written by Claude, an AI, from this page:";
export const somethingWrong = "Something wrong?";
export const noMailApp = `This device has no mail app set up. Our address is ${supportAddress}.`;

/** Why the fact is here, with the name the reader's paper gives to the Section it is for. */
export function reasonLine({ day }: Fact, sectionName: string | undefined): string {
  if (day !== undefined) {
    return "Because of today’s date";
  }
  return sectionName === undefined ? "For everybody, today" : `Because ${sectionName} is in your paper`;
}

/** The email about a fact, with its title as the subject. */
export function reportUrl({ title }: Fact): string {
  return `mailto:${supportAddress}?subject=${encodeURIComponent(`${didYouKnow}: ${title}`)}`;
}
