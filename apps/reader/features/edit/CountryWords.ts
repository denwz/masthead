import { type SuggestedSite } from "@slowpaper/core";

import { type Country, inSentence } from "./Countries";
import { languageOf } from "./Languages";

/** The words for news from a country (docs/specs/022-news-from-your-country.md). */

export const newsFromACountry = "News from a country";
export const countriesLine = "Choose one, and see the news sites we suggest. You can add more countries later.";
export const findCountryLabel = "Find a country";
export const noSuchCountry = "No country by that name. Try its name in English.";
export const regionHeading = "From your settings";
export const withListHeading = "With a list";
export const moreWithListHeading = "More with a list";
export const noListHeading = "No list yet";
/** Above every country when the lists didn't come, so which ones have one isn't known. */
export const everyCountryHeading = "Every country";
export const everyCountryLine = "You can add a site you know.";
export const noListLine = "We’re still making these. You can add a site you know.";
export const smallHeading = "Small and independent";
export const smallLine = "From small newsrooms. Some days they have nothing new.";
export const addASite = "Add a site";
export const addAnotherSite = "Add another site you know";
export const tickASite = "Tick a site to add";

/** While the lists are fetched, which takes five seconds at most. */
export const listsLoading = "Fetching the list of sites…";

export const listsOffline = {
  title: "You’re offline",
  body: "The list of sites can’t be shown. You can try again when you’re back online, or add a site you know.",
};
export const listsFailed = {
  title: "The list of sites didn’t arrive",
  body: "Try again in a moment, or add a site you know.",
};
export const tryAgain = "Try again";
export const noSuchPlace = { title: "We don’t know this country", body: "Go back and choose one from the list." };

const countWords = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
const inWords = (count: number): string => countWords[count] ?? String(count);
const sitesInWords = (count: number): string => `${inWords(count)} ${count === 1 ? "site" : "sites"}`;
export const siteCount = (count: number): string => `${count} ${count === 1 ? "site" : "sites"}`;

const capitalized = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

export const notReady = (country: Country): string =>
  `Our list for ${inSentence(country)} isn’t ready yet. You can add a site you know.`;

/** For a list that we made and that has nothing on it, or nothing any more (item 10). */
export const noSiteFor = (country: Country): string => `We have no site for ${inSentence(country)}. Do you know one?`;

export const addCountry = (country: Country, sites: number): string =>
  `Add ${inSentence(country)}, ${siteCount(sites)}`;

export const whatHappens = (country: Country, hasSection: boolean): string =>
  (hasSection
    ? `They join your ${country.name} section. `
    : `${capitalized(inSentence(country))} becomes a section of your paper. `) +
  "Your phone fetches these straight from the sites. " +
  "Most of these publishers haven’t agreed to be in Slowpaper.";

export const alreadyInSection = (section: string): string => `Already in your ${section} section`;

export const paperIsFull = (most: number): string =>
  `Your paper has ${most} sites, as many as it can hold. Remove one first.`;
export const roomFor = (left: number, most: number): string =>
  `Your paper has room for ${siteCount(left)} more: it holds ${most}. Take a tick away.`;

/** With fewer sites than this, or than three publishers, the page says how many it found (item 10). */
const enough = { sites: 5, publishers: 3 };

/** The language of every site, when they share one the app can name; each row names its own otherwise. */
export function sharedLanguage(sites: readonly SuggestedSite[]): string | null {
  const [language, ...others] = new Set(sites.map((site) => site.language));
  return language === undefined || others.length > 0 ? null : (languageOf(language)?.name ?? null);
}

/** What stands under the country's name: what we found, and which we ticked and why (items 2 and 10). */
export function countryLine(
  country: Country,
  sites: readonly SuggestedSite[],
  alreadyThere: readonly string[],
): string {
  const main = sites.filter((site) => !site.small);
  const ours = sites.filter((site) => site.ticked);
  const ticked = ours.filter(({ url }) => !alreadyThere.includes(url)).length;
  const language = sharedLanguage(sites);
  const isShort = main.length < enough.sites || new Set(main.map((site) => site.publisher)).size < enough.publishers;
  const found = isShort
    ? `We found ${sitesInWords(sites.length)} for ${inSentence(country)}${language === null ? "" : `, ${sites.length === 1 ? "" : "all "}in ${language}`}.`
    : language === null
      ? ""
      : `All in ${language}.`;
  const choice =
    alreadyThere.length === sites.length
      ? sites.length === 1
        ? "It is in your paper."
        : "All of them are in your paper."
      : ticked === 0
        ? ours.length > 0
          ? "You have the ones we’d tick. Add more if you like."
          : "Tick the ones you want."
        : ticked === sites.length && ticked > 1
          ? `We ticked all ${inWords(ticked)} for the day’s main news. Change it as you like.`
          : `${alreadyThere.length > 0 ? "You have some of them. " : ""}We ticked ${inWords(ticked)} for the day’s main news. Change it as you like.`;
  return [found, choice].filter((part) => part !== "").join(" ");
}
