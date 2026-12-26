import { describe, expect, it } from "@jest/globals";

import { feedDate } from "./FeedDate";

describe("feedDate", () => {
  it.each([
    ["Sun, 13 Dec 2026 07:00:00 GMT", "2026-12-13T07:00:00.000Z"],
    ["Sun, 13 Dec 2026 07:00:00 +0100", "2026-12-13T06:00:00.000Z"],
    ["Sun, 13 Dec 2026 07:00 +0000", "2026-12-13T07:00:00.000Z"],
    ["Sun, 13 Dec 2026 07:00:00 +03:00", "2026-12-13T04:00:00.000Z"],
    ["13 Dec 2026 07:00:00 GMT", "2026-12-13T07:00:00.000Z"],
    ["Sun, 3 December 2026 07:00:00 -0330", "2026-12-03T10:30:00.000Z"],
    ["Sun, 13 Dec 26 07:00:00 EST", "2026-12-13T12:00:00.000Z"],
    ["Sun, 13 Dec 2026 07:00:00", "2026-12-13T07:00:00.000Z"],
    ["2026-12-13T07:00:00+01:00", "2026-12-13T06:00:00.000Z"],
    ["2026-12-13T07:00:00.250Z", "2026-12-13T07:00:00.250Z"],
    ["2026-12-13 07:00:00Z", "2026-12-13T07:00:00.000Z"],
    ["2026-12-13", "2026-12-13T00:00:00.000Z"],
  ])("reads %s", (text, moment) => {
    expect(new Date(feedDate(text) ?? NaN).toISOString()).toBe(moment);
  });

  it.each(["", "yesterday", "13 Foo 2026 07:00:00 GMT", `13 Dec 2026 07:00:00 ${"x".repeat(200)}`])(
    "finds no date in %j",
    (text) => {
      expect(feedDate(text)).toBeNull();
    },
  );
});
