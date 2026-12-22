import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { findStarterPaper, type StarterPaper } from "@slowpaper/core";

import { fallbackHour, hourCutoff, isDatedHour, minutesLate } from "./Schedule.ts";

const morningBrief = findStarterPaper("morning-brief") as StarterPaper;

describe("hourCutoff", () => {
  it("is now within the hour, and the hour's last millisecond after it", () => {
    assert.equal(hourCutoff("2027-01-10T14", Date.UTC(2027, 0, 10, 14, 41)), Date.UTC(2027, 0, 10, 14, 41));
    assert.equal(hourCutoff("2027-01-10T14", Date.UTC(2027, 0, 10, 15, 0, 30)), Date.UTC(2027, 0, 10, 14, 59, 59, 999));
  });
});

describe("fallbackHour", () => {
  it("is the hour whose on-time mark passed last", () => {
    assert.equal(fallbackHour(Date.UTC(2027, 0, 10, 14, 50)), "2027-01-10T14");
    assert.equal(fallbackHour(Date.UTC(2027, 0, 10, 15, 20)), "2027-01-10T14");
    assert.equal(fallbackHour(Date.UTC(2027, 0, 10, 15, 30)), "2027-01-10T15");
  });
});

describe("minutesLate", () => {
  it("is 0 up to 30 minutes past the top of the hour, and counts whole minutes after", () => {
    assert.equal(minutesLate("2027-01-10T14", Date.UTC(2027, 0, 10, 14, 30)), 0);
    assert.equal(minutesLate("2027-01-10T14", Date.UTC(2027, 0, 10, 14, 30, 5)), 1);
    assert.equal(minutesLate("2027-01-10T14", Date.UTC(2027, 0, 10, 14, 41)), 11);
  });
});

describe("isDatedHour", () => {
  it("is the hour serving 06:30 in London and every hour after it on that day", () => {
    assert.equal(isDatedHour(morningBrief, "2027-01-10T04"), false);
    assert.equal(isDatedHour(morningBrief, "2027-01-10T05"), true);
    assert.equal(isDatedHour(morningBrief, "2027-01-10T23"), true);
  });

  it("keeps to local time on the days the clocks change", () => {
    // 28 March 2027: BST begins, so 06:30 local is 05:30 UTC, served by 04Z.
    assert.equal(isDatedHour(morningBrief, "2027-03-28T03"), false);
    assert.equal(isDatedHour(morningBrief, "2027-03-28T04"), true);
    // 23:00 UTC is already the next local day in summer, before that day's hour.
    assert.equal(isDatedHour(morningBrief, "2027-06-10T23"), false);
  });
});
