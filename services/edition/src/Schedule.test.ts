import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { findStarterPaper, type StarterPaper } from "@slowpaper/core";
import { isDue, isLate, minutesLate, todayFor } from "./Schedule.ts";

const morningBrief = findStarterPaper("morning-brief") as StarterPaper;

const minute = 60 * 1000;

describe("the delivery schedule", () => {
  it("builds nothing at 05:29 and builds at 05:30 for a 06:30 delivery", () => {
    assert.equal(isDue(morningBrief, Date.UTC(2027, 0, 10, 5, 29), false), false);
    assert.equal(isDue(morningBrief, Date.UTC(2027, 0, 10, 5, 30), false), true);
  });

  it("keeps to local time on the days the clocks change", () => {
    // 28 March 2027: BST begins, so 05:30 local is 04:30 UTC.
    assert.equal(isDue(morningBrief, Date.UTC(2027, 2, 28, 4, 29), false), false);
    assert.equal(isDue(morningBrief, Date.UTC(2027, 2, 28, 4, 30), false), true);
    // 31 October 2027: GMT again, so 05:30 local is 05:30 UTC.
    assert.equal(isDue(morningBrief, Date.UTC(2027, 9, 31, 5, 29), false), false);
    assert.equal(isDue(morningBrief, Date.UTC(2027, 9, 31, 5, 30), false), true);
  });

  it("stays due after a skipped run, until today's Edition is published", () => {
    assert.equal(isDue(morningBrief, Date.UTC(2027, 0, 10, 6, 10), false), true);
    assert.equal(isDue(morningBrief, Date.UTC(2027, 0, 10, 23, 0), false), true);
    assert.equal(isDue(morningBrief, Date.UTC(2027, 0, 10, 6, 10), true), false);
  });

  it("is late only once the delivery time has passed with nothing published", () => {
    assert.equal(isLate(morningBrief, Date.UTC(2027, 0, 10, 6, 30) - minute, false), false);
    assert.equal(isLate(morningBrief, Date.UTC(2027, 0, 10, 6, 30), false), true);
    assert.equal(isLate(morningBrief, Date.UTC(2027, 0, 10, 6, 30), true), false);
  });

  it("counts an Edition published after the delivery time as late, by at least a minute", () => {
    const delivery = Date.UTC(2027, 0, 10, 6, 30);
    assert.equal(minutesLate(morningBrief, delivery - minute), 0);
    assert.equal(minutesLate(morningBrief, delivery), 0);
    assert.equal(minutesLate(morningBrief, delivery + 1000), 1);
    assert.equal(minutesLate(morningBrief, delivery + 22 * minute), 22);
    assert.equal(minutesLate(morningBrief, delivery + 22 * minute + 59 * 1000), 22);
    // 28 March 2027: BST, so a 06:30 delivery is 05:30 UTC.
    assert.equal(minutesLate(morningBrief, Date.UTC(2027, 2, 28, 5, 52)), 22);
  });

  it("dates today's Edition by the Paper's own day", () => {
    assert.equal(todayFor(morningBrief, Date.UTC(2027, 5, 1, 23, 30)), "2027-06-02");
    assert.equal(todayFor(morningBrief, Date.UTC(2027, 0, 10, 5, 30)), "2027-01-10");
  });
});
