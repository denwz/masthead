import { describe, expect, it } from "@jest/globals";
import { nothingParked, park, type ParkedLink } from "@slowpaper/core";

import { parkedHeadline, parkedLine, printedLine } from "./ParkedWords";

function linkTo(url: string, title: string | null = null): ParkedLink {
  const at = new Date(2026, 11, 13, 23, 59).getTime();
  return park(nothingParked, { url, title, at }).links[0] as ParkedLink;
}

describe("the words of a parked page", () => {
  it("are its title, or its address without what every address has", () => {
    expect(parkedHeadline(linkTo("https://www.nos.nl/a", "Tides"))).toBe("Tides");
    expect(parkedHeadline(linkTo("https://www.nos.nl/a/"))).toBe("nos.nl/a");
    expect(parkedHeadline(linkTo(`https://nos.nl/${"a".repeat(200)}`))).toHaveLength(91);
  });

  it("name the site and the day on the phone's calendar", () => {
    const link = linkTo("https://www.nos.nl/a");
    expect(parkedLine(link)).toBe("nos.nl. Parked on Sunday, 13\u00A0December.");
    expect(printedLine({ ...link, printedOn: "2026-12-14" })).toBe("nos.nl. Printed on Monday, 14\u00A0December.");
  });
});
