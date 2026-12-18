import { describe, expect, it } from "@jest/globals";

import {
  clockTime,
  colophon,
  indexDetail,
  longDate,
  lateLine,
  offlineLine,
  pageLine,
  quietSectionLine,
  shortDate,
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
    const section = { sectionId: "news", name: "News", page: 2, onFrontPage: 0 };
    expect(indexDetail({ ...section, storyCount: 5 })).toBe("5 stories, page 2");
    expect(indexDetail({ ...section, storyCount: 1 })).toBe("1 story, page 2");
    expect(indexDetail({ ...section, storyCount: 0 })).toBe("Quiet today, page 2");
  });

  it("says why a Section is quiet", () => {
    const row = { kind: "quietSection" as const, key: "quiet:sport", sectionId: "sport", name: "Sport" };
    expect(quietSectionLine({ ...row, why: "nothing_arrived", onFrontPage: 0 })).toBe(
      "Quiet day in Sport. Nothing from your sources since yesterday.",
    );
    expect(quietSectionLine({ ...row, why: "on_front_page", onFrontPage: 1 })).toBe(
      "Quiet day in Sport. Its one story today is on the front page.",
    );
    expect(quietSectionLine({ ...row, why: "on_front_page", onFrontPage: 2 })).toBe(
      "Quiet day in Sport. Its 2 stories today are on the front page.",
    );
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

  it("names the paper shown while today's is late", () => {
    expect(lateLine("2026-12-13")).toBe("Today’s paper is running late. This is the paper for Sunday, 13 December.");
  });

  it("tells an offline reader which paper they have", () => {
    expect(offlineLine("2026-12-14", true)).toBe("You’re offline. Today’s paper is already here.");
    expect(offlineLine("2026-12-13", false)).toBe("You’re offline. This is the paper for Sunday, 13 December.");
  });
});
