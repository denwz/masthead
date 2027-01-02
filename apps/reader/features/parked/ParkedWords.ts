import { mostParkedPrinted, parkedKeptDays, type ParkedLink } from "@slowpaper/core";

import { localDate, shortDate } from "../edition/Words";

/** An address longer than this fills the screen, and its end says little. */
const longestAddressShown = 90;

/** The page's title; for one that has none, its address without the part every address has. */
export function parkedHeadline({ title, url }: ParkedLink): string {
  if (title !== null) {
    return title;
  }
  const address = url.replace(/^https?:\/\/(?:www\.)?/, "").replace(/\/$/, "");
  return address.length > longestAddressShown ? `${address.slice(0, longestAddressShown)}…` : address;
}

/** "theguardian.com. Parked on Tuesday, 29 December." */
export function parkedLine({ site, parkedAt }: ParkedLink): string {
  return `${site}. ${parkedOn({ parkedAt })}.`;
}

export function parkedOn({ parkedAt }: Pick<ParkedLink, "parkedAt">): string {
  return `Parked on ${shortDate(localDate(parkedAt))}`;
}

export function printedLine({ site, printedOn }: ParkedLink): string {
  return printedOn === null ? site : `${site}. Printed on ${shortDate(printedOn)}.`;
}

/** The way on from a page that isn't read in the paper: it can be anything, also a video or a shop. */
export function openPageLabel(site: string): string {
  return `Open it at ${site}`;
}

/** The end of a parked page. It can be a copy, so its site is only where the phone found it. */
export function parkedCredit(site: string, author: string | null): string {
  const by = author === null ? "" : ` by ${author}`;
  return `This page${by} is from ${site}.`;
}

export const backToParked = "Back to parked pages";

export const keepLabel = "Keep for the next paper";
export const keptLabel = "In the next paper too";
export const takeOutLabel = "Take out";
export const keepAgainLabel = "Print again";

export const parkedPages = "Parked pages";
export const parkedPagesLine =
  "Pages you save here are in your next paper, once. They stay on this device, and Slowpaper doesn’t see them.";

export const parkAddressLabel = "The address of a page";
export const parkLabel = "Park it";
export const titleReading =
  "By itself, this device opens the page once, only to read its title and the line the site gives with it. The site sees that visit as it sees any other.";
export const parkedNow = "Parked for your next paper.";
export const notAnAddress =
  "That isn’t the address of one web page. Copy it from your browser and paste it here, one at a time.";

export const waitingHeading = "For your next paper";
export const nothingWaits = "Nothing is parked.";
export const tenAtMost = `A paper prints ${mostParkedPrinted} of them at most, the oldest first.`;
export const pastHeading = `Printed in the last ${parkedKeptDays} days`;

export const parkedNotSaved = "That couldn’t be saved on this device, so it was undone. Try again.";
export const parkedOffline = "That page needs a connection. Try again when you’re online.";
export const parkedPageFailed = "That page didn’t open. Try again in a moment.";
