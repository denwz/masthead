import { describe, expect, it } from "@jest/globals";

import { fullStoryLabel, notInPaper, offlineNotice, pageFailedNotice, published } from "./ArticleWords";

const edition = { date: "2026-12-18", timezone: "Europe/London" };

describe("published", () => {
  it("gives the time alone for a story from the Edition's own day", () => {
    expect(published(Date.UTC(2026, 11, 18, 7, 12), edition)).toBe("Published 07:12");
  });

  it("says yesterday for a story from the day before", () => {
    expect(published(Date.UTC(2026, 11, 17, 21, 40), edition)).toBe("Published yesterday, 21:40");
  });

  it("names the day for anything older", () => {
    expect(published(Date.UTC(2026, 11, 15, 9, 5), edition)).toBe("Published Tuesday, 15\u00a0December, 09:05");
  });

  it("reads the day in the Paper's timezone", () => {
    expect(published(Date.UTC(2026, 11, 17, 23, 30), { date: "2026-12-18", timezone: "Europe/Istanbul" })).toBe(
      "Published 02:30",
    );
  });
});

describe("the Article view's words", () => {
  it("names the publisher in the action", () => {
    expect(fullStoryLabel("The Harbour Courier")).toBe("Read the full story at The Harbour Courier");
  });

  it("says what the reader can do when the full story cannot open", () => {
    expect(offlineNotice).toBe("The full story needs a connection. Try again when you’re online.");
    expect(pageFailedNotice).toBe("The publisher’s page didn’t open. Try again in a moment.");
  });

  it("offers the way back from a story the paper does not hold", () => {
    expect(notInPaper.title).toBe("Not in your latest paper");
    expect(notInPaper.body).toBe("The story this link points to isn’t in your latest Edition.");
    expect(notInPaper.back("The Masthead Daily")).toBe("Back to The Masthead Daily");
    expect(notInPaper.back(null)).toBe("Open your latest paper");
  });
});
