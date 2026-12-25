import type { MissingFeed } from "@slowpaper/core";

import type { LookedFor } from "../feeds/LookForFeed";
import { languageOf } from "./Languages";

/** The words for the sources a reader adds by their address (docs/specs/017-add-your-own-sources.md). */

export const addressLabel = "Web address";
export const addressHint = "A site you read, such as a newspaper, a blog or a newsletter, in any language.";
export const lookLabel = "Look for its stories";
export const lookAgainLabel = "Look again";
export const stopLookingLabel = "Stop looking";
export const checkedHeading = "Or one we have checked";
export const newestHeading = "Newest stories";
export const changeLabel = "Change the name or language";
export const backLabel = "Back";
export const nameLabel = "Name";
export const languageLabel = "Language";
export const findLanguageLabel = "Find a language";
export const chosenLabel = "Chosen";
export const noSuchLanguage = "No language by that name. Try its name in English.";
export const changeLanguageLabel = "Change its language";
export const changeLanguageOf = (source: string): string => `Change the language of ${source}`;

export const sourceGone = { title: "This source is gone", body: "It was removed from your paper." };

export type SiteProblem = { title: string; body: string };

/** A site as the reader knows it: "nos.nl" for https://www.nos.nl/nieuws. */
export function hostOf(address: string): string {
  return new URL(address).hostname.replace(/^www\./, "");
}

export const lookingAt = (site: string): string => `Looking at ${site}…`;
export const addTo = (section: string): string => `Add to ${section}`;
export const alreadyIn = (section: string): string => `It’s already in ${section}.`;
export const tooMany = (most: number): string =>
  `Your paper has ${most} sites of your own, the most it can take. Remove one to add this one.`;
export const languageOfSource = (source: string): string => `The language of ${source}`;

const inLanguage = (tag: string | null): string | null => {
  const language = languageOf(tag);
  return language === undefined ? null : language.name;
};

export function foundAt(site: string, language: string | null): string {
  const name = inLanguage(language);
  return name === null ? `Found at ${site}. We don’t know its language.` : `Found at ${site}. In ${name}.`;
}

export const whoFetches = (site: string): string =>
  `Slowpaper will fetch these stories straight from ${site}. ` +
  "That site sees your IP address, and so does any other that its stories or pictures come from. " +
  "We haven’t checked this source or its terms.";

export const severalFound = (site: string): SiteProblem => ({
  title: `${site} has more than one list of stories`,
  body: "Pick the one you want.",
});

const lookForRss = "Look on the site for “RSS” and put that address here instead.";

/** What to say when looking for a site's stories brought none. */
export function problemOf(site: string, answer: Exclude<LookedFor, { kind: "feed" | "several" }>): SiteProblem {
  switch (answer.kind) {
    case "offline":
      return { title: "You’re offline", body: "Adding a site needs a connection. Your paper stays as it is." };
    case "none":
      return {
        title: `No stories found at ${site}`,
        body: `The site doesn’t say where its stories are. ${lookForRss}`,
      };
    case "gone":
      return {
        title: `There’s nothing at ${site}`,
        body: "The site has no page at this address. Check it, or try the site’s first page.",
      };
    case "refused":
      return { title: "That isn’t a web address", body: "Type it as you would in a browser, such as nos.nl." };
    case "declined":
      return {
        title: `${site} asked us to stop`,
        body: "Its publisher doesn’t want its stories in Slowpaper, so the app doesn’t fetch them.",
      };
    case "unusable":
      return { title: `Slowpaper can’t read ${site}`, body: `The site answered, but not with stories. ${lookForRss}` };
    case "unreachable":
      return { title: `${site} didn’t answer`, body: "Check the address, or try again in a moment." };
  }
}

const monthAndYear = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });

export const emptyFeed = (site: string): SiteProblem => ({
  title: `No stories at ${site} now`,
  body: "The site has a list for its stories, but it’s empty.",
});

export function stoppedFeed(newest: number): SiteProblem {
  return {
    title: "These stories have stopped",
    body: `The newest one is from ${monthAndYear.format(newest)}. The site may have moved them. ${lookForRss}`,
  };
}

/** Under a source's name in its Section: where it comes from, and what kept it out of the last paper. */
export function sourceDetail(address: string, language: string | null, missing: MissingFeed | null): string {
  const name = inLanguage(language);
  const from = name === null ? `From ${hostOf(address)}.` : `From ${hostOf(address)}, in ${name}.`;
  return missing === null ? from : `${from} ${missingSource[missing]}`;
}

const missingSource: Record<MissingFeed, string> = {
  noAnswer: "The last paper went without it: it gave no stories we could read in time.",
  empty: "It had no stories for the last paper.",
  gone: "Its stories are no longer at this address.",
  quiet: "It has had no new story for three months.",
  declined: "Its publisher asked us to stop, so its stories no longer come.",
};

function listed(names: string[]): string {
  const last = names.at(-1) as string;
  return names.length === 1 ? last : `${names.slice(0, -1).join(", ")} and ${last}`;
}

const missingHere: Record<MissingFeed, (names: string, one: boolean) => string> = {
  noAnswer: (names, one) =>
    `This paper went without ${names}: ${one ? "it" : "they"} gave no stories we could read in time.`,
  empty: (names, one) => `${names} had no stories ${one ? "in its list" : "in their lists"}.`,
  gone: (names, one) => `${names} no longer ${one ? "has its" : "have their"} stories at the address you gave.`,
  quiet: (names, one) => `${names} ${one ? "has" : "have"} had no new story for three months.`,
  declined: (names, one) => `${names} asked us to stop, so ${one ? "its" : "their"} stories no longer come.`,
};

/** At the end of the paper: which of the reader's own sources are missing from it, and why (item 7). */
export function missingLines(sources: readonly { name: string; feed?: { missing: MissingFeed | null } }[]): string[] {
  return (Object.keys(missingHere) as MissingFeed[]).flatMap((why) => {
    const names = sources.filter((source) => source.feed?.missing === why).map((source) => source.name);
    return names.length === 0 ? [] : [missingHere[why](listed(names), names.length === 1)];
  });
}
