import { describe, expect, it } from "@jest/globals";
import { parkedSection } from "@slowpaper/core";

import {
  clockTime,
  colophon,
  indexDetail,
  longDate,
  moonLine,
  openingLine,
  lateLine,
  nothingTodayLine,
  offlineLine,
  pageLine,
  shortDate,
  yearDayLine,
} from "./Words";

const end = {
  kind: "end" as const,
  key: "end" as const,
  paperName: "The Masthead Daily",
  date: "2026-12-14",
  timezone: "Europe/London",
  nextDelivery: Date.UTC(2026, 11, 15, 6, 30),
  storyCount: 22,
  sourceCount: 9,
  pageCount: 6,
};

describe("the Edition's words", () => {
  it("writes the masthead's date in full and the colophon's without the year, kept on one line", () => {
    expect(longDate("2026-12-14")).toBe("Monday, 14 December 2026");
    expect(shortDate("2026-12-14")).toBe("Monday, 14 December");
  });

  it("reads the bundle's date as the Paper's own date, whatever the device's timezone", () => {
    expect(longDate("2027-03-28")).toBe("Sunday, 28 March 2027");
  });

  it("gives times in the Paper's timezone, on the 24-hour clock", () => {
    expect(clockTime(Date.UTC(2026, 11, 15, 6, 30), "Europe/London")).toBe("06:30");
    expect(clockTime(Date.UTC(2027, 6, 1, 5, 30), "Europe/London")).toBe("06:30");
    expect(clockTime(Date.UTC(2026, 11, 14, 17, 30), "Pacific/Auckland")).toBe("06:30");
  });

  it("numbers pages", () => {
    expect(pageLine(3, 6)).toBe("Page 3 of 6");
  });

  it("describes each Section in the index", () => {
    const section = { sectionId: "news", name: "News", page: 2 };
    expect(indexDetail({ ...section, storyCount: 5 })).toBe("5 stories, page 2");
    expect(indexDetail({ ...section, storyCount: 1 })).toBe("1 story, page 2");
    expect(indexDetail({ ...section, sectionId: parkedSection.id, storyCount: 3 })).toBe("3 links, page 2");
  });

  it("names the Sections that got nothing in one sentence", () => {
    expect(nothingTodayLine(["Sport"])).toBe("Nothing today for Sport.");
    expect(nothingTodayLine(["Sport", "Culture"])).toBe("Nothing today for Sport or Culture.");
    expect(nothingTodayLine(["World", "Sport", "Culture"])).toBe("Nothing today for World, Sport or Culture.");
  });

  it("ends the paper with its date, the next edition and what it held", () => {
    expect(colophon(end)).toEqual({
      line: "That’s the paper for Monday, 14 December.",
      nextLine: "Next edition 06:30.",
      detail: "22 stories from 9 of your sources, in 6 pages.",
    });
    expect(colophon({ ...end, storyCount: 1, sourceCount: 1, pageCount: 1 }).detail).toBe(
      "1 story from 1 of your sources, in 1 page.",
    );
  });

  it("names the day of the next edition when it isn't the next day's", () => {
    const friday = { ...end, nextDelivery: end.nextDelivery + 3 * 24 * 60 * 60 * 1000 };
    expect(colophon(friday).nextLine).toBe("Next edition Friday 06:30.");
  });

  it("names the paper shown while today's is late", () => {
    expect(lateLine("2026-12-13")).toBe("Your paper is running late. This is the paper for Sunday, 13 December.");
  });

  it("tells an offline reader which paper they have", () => {
    expect(offlineLine("2026-12-14", true)).toBe("You’re offline. Your paper is already here.");
    expect(offlineLine("2026-12-13", false)).toBe("You’re offline. This is the paper for Sunday, 13 December.");
  });
});

describe("the opening line", () => {
  const row = {
    kind: "opening" as const,
    key: "opening" as const,
    cutoff: Date.UTC(2026, 11, 25, 5, 9),
    timezone: "Europe/London",
    storyCount: 40,
    minutes: 7,
    parkedCount: 0,
  };

  it("greets the reader and says how much there is", () => {
    expect(openingLine(row)).toBe("Good morning. Forty stories today, about seven minutes to look through.");
    expect(openingLine({ ...row, storyCount: 23, minutes: 4 })).toMatch(/Twenty-three stories today, about four min/);
    expect(openingLine({ ...row, storyCount: 6, minutes: 1 })).toMatch(/Six stories today, about a minute to look/);
    expect(openingLine({ ...row, storyCount: 112, minutes: 16 })).toMatch(/112 stories today, about sixteen minutes/);
    expect(openingLine({ ...row, storyCount: 1, minutes: 1 })).toMatch(/One story today, about a minute to look/);
  });

  it("says where the pages are that the reader parked", () => {
    expect(openingLine({ ...row, parkedCount: 3 })).toMatch(
      / to look through\. Your three parked pages are on page two\.$/,
    );
    expect(openingLine({ ...row, parkedCount: 1 })).toMatch(/ Your parked page is on page two\.$/);
  });

  it("greets for the time the Edition arrived, where it is read", () => {
    const greetings = [0, 4, 10, 11, 16, 17, 22].map(
      (hour) => openingLine({ ...row, cutoff: Date.UTC(2026, 11, 25, hour, 9) }).split(".")[0],
    );
    expect(greetings).toEqual([
      "Good morning",
      "Good morning",
      "Good morning",
      "Good afternoon",
      "Good afternoon",
      "Good evening",
      "Good evening",
    ]);
    expect(openingLine({ ...row, timezone: "Asia/Tokyo" })).toMatch(/^Good afternoon\./);
  });
});

describe("the daily corner", () => {
  it("tells the moon from its nearest phase", () => {
    const lines = [0, 1, 3, -1, -4].map((days) => moonLine({ phase: "full", days }));
    expect(lines).toEqual([
      "The moon is full.",
      "The moon is one day past full.",
      "The moon is three days past full.",
      "The moon is one day short of full.",
      "The moon is four days short of full.",
    ]);
    expect(moonLine({ phase: "firstQuarter", days: -2 })).toBe("The moon is two days short of its first quarter.");
    expect(moonLine({ phase: "lastQuarter", days: 2 })).toBe("The moon is two days past its last quarter.");
    expect(moonLine({ phase: "new", days: 0 })).toBe("The moon is new.");
  });

  it("counts the year", () => {
    expect(yearDayLine({ day: 359, left: 6 })).toBe("Day 359 of the year. Six to go.");
    expect(yearDayLine({ day: 100, left: 265 })).toBe("Day 100 of the year. 265 to go.");
    expect(yearDayLine({ day: 365, left: 0 })).toBe("Day 365 of the year. The last one.");
  });
});
