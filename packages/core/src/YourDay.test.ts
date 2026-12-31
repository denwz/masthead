import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  type Appointment,
  dayShown,
  firstLines,
  inOrder,
  leftOutNow,
  parseYourDay,
  yourDayOff,
  yourDayVersion,
} from "./YourDay.ts";

const amsterdam = "Europe/Amsterdam";

const at = (title: string, starts: string | null, ends: string | null, isAllDay = false): Appointment => ({
  title,
  isAllDay,
  starts,
  ends,
});

describe("the day a paper speaks of", () => {
  const morning = { date: "2026-12-14", cutoff: Date.UTC(2026, 11, 14, 5), timezone: amsterdam };

  it("is today, also in yesterday's paper", () => {
    assert.deepEqual(dayShown(morning, Date.UTC(2026, 11, 14, 9), amsterdam), { date: "2026-12-14", is: "today" });
    assert.deepEqual(dayShown(morning, Date.UTC(2026, 11, 15, 4), amsterdam), { date: "2026-12-15", is: "today" });
  });

  it("is tomorrow in a paper that arrives at 15:00 or later, until midnight on the phone", () => {
    // Delivered at 15:00 in Amsterdam, 14:00 UTC, so it was cut off at 13:00 UTC.
    const evening = { ...morning, cutoff: Date.UTC(2026, 11, 14, 13) };
    assert.deepEqual(dayShown(evening, Date.UTC(2026, 11, 14, 14), amsterdam), { date: "2026-12-15", is: "tomorrow" });
    assert.deepEqual(dayShown(evening, Date.UTC(2026, 11, 14, 23, 1), amsterdam), { date: "2026-12-15", is: "today" });
    const before = { ...morning, cutoff: Date.UTC(2026, 11, 14, 12) };
    assert.equal(dayShown(before, Date.UTC(2026, 11, 14, 14), amsterdam).is, "today");
  });

  it("is still today in a paper delivered at 14:45, whose run was cut off some minutes into its hour", () => {
    const at1445 = { ...morning, cutoff: Date.UTC(2026, 11, 14, 12, 12) };
    assert.equal(dayShown(at1445, Date.UTC(2026, 11, 14, 14), amsterdam).is, "today");
    const at1500 = { ...morning, cutoff: Date.UTC(2026, 11, 14, 13, 12) };
    assert.equal(dayShown(at1500, Date.UTC(2026, 11, 14, 14), amsterdam).is, "tomorrow");
  });

  it("goes by the time of printing in one the reader printed, whenever they read it", () => {
    const printed = { ...morning, cutoff: Date.UTC(2026, 11, 14, 13, 5), printedAt: Date.UTC(2026, 11, 14, 13, 40) };
    assert.equal(dayShown(printed, Date.UTC(2026, 11, 14, 13, 40), amsterdam).is, "today");
    assert.equal(dayShown(printed, Date.UTC(2026, 11, 14, 14, 4), amsterdam).is, "today");
    const later = { ...printed, printedAt: Date.UTC(2026, 11, 14, 14, 1) };
    assert.equal(dayShown(later, Date.UTC(2026, 11, 14, 14, 4), amsterdam).is, "tomorrow");
  });

  it("is tomorrow for one just before midnight and today for one just after", () => {
    const late = { ...morning, cutoff: Date.UTC(2026, 11, 14, 21) };
    assert.equal(dayShown(late, Date.UTC(2026, 11, 14, 22, 50), amsterdam).is, "tomorrow");
    const early = { ...morning, cutoff: Date.UTC(2026, 11, 13, 22) };
    assert.equal(dayShown(early, Date.UTC(2026, 11, 13, 23, 20), amsterdam).is, "today");
  });

  it("follows the phone after a trip, in a paper from before it", () => {
    const istanbul = { date: "2026-12-14", cutoff: Date.UTC(2026, 11, 14, 2, 10), timezone: "Europe/Istanbul" };
    const eveningInNewYork = Date.UTC(2026, 11, 15, 1);
    assert.deepEqual(dayShown(istanbul, eveningInNewYork, "America/New_York"), { date: "2026-12-14", is: "today" });
    assert.equal(dayShown(istanbul, eveningInNewYork, "Europe/Istanbul").date, "2026-12-15");
  });

  it("crosses the end of a year, and the days the clocks change", () => {
    const newYear = { date: "2026-12-31", cutoff: Date.UTC(2026, 11, 31, 16), timezone: amsterdam };
    assert.equal(dayShown(newYear, Date.UTC(2026, 11, 31, 18), amsterdam).date, "2027-01-01");
    const spring = { date: "2027-03-27", cutoff: Date.UTC(2027, 2, 27, 16), timezone: amsterdam };
    assert.equal(dayShown(spring, Date.UTC(2027, 2, 27, 18), amsterdam).date, "2027-03-28");
  });
});

describe("the calendars that are left out", () => {
  const work = { id: "1", title: "Work", account: "Gmail" };
  const home = { id: "2", title: "Home", account: "Gmail" };

  it("are found by identifier, also after a new name", () => {
    assert.deepEqual(leftOutNow([work], [{ ...work, title: "Office" }, { ...work, id: "3" }, home]), ["1"]);
  });

  it("are found by name and account once iOS gave them another identifier", () => {
    assert.deepEqual(leftOutNow([work], [{ ...work, id: "9" }, { ...work, id: "8", account: "iCloud" }, home]), ["9"]);
    assert.deepEqual(leftOutNow([work], [home]), []);
  });
});

describe("the order of the appointments", () => {
  it("starts with what fills the day, then what began before it, then the rest by their time", () => {
    const given = [
      at("Dinner", "19:00", "21:00"),
      at("Night train", null, "07:40"),
      at("Dentist", "09:30", "10:00"),
      at("Ada's birthday", null, null, true),
      at("Call", "09:30", "09:45"),
      at("Conference", null, null),
    ];
    assert.deepEqual(
      inOrder(given).map(({ title }) => title),
      ["Ada's birthday", "Conference", "Night train", "Dentist", "Call", "Dinner"],
    );
  });
});

describe("the appointments that get a line", () => {
  const birthday = at("Birthday", null, null, true);
  const train = at("Night train", null, "07:40");
  const dentist = at("Dentist", "09:30", "10:00");
  const dinner = at("Dinner", "19:00", null);
  const day = [birthday, train, dentist, dinner];

  it("are those still to come, in the order of the day", () => {
    assert.deepEqual(firstLines(day, 2, "07:39"), [birthday, train]);
    assert.deepEqual(firstLines(day, 2, "07:40"), [birthday, dentist]);
    assert.deepEqual(firstLines(day, 2, "12:00"), [birthday, dinner]);
  });

  it("are filled up with the last ones that are over, and are simply the first on another day", () => {
    assert.deepEqual(firstLines(day, 3, "12:00"), [birthday, dentist, dinner]);
    assert.deepEqual(firstLines(day, 9, "12:00"), day);
    assert.deepEqual(firstLines(day, 2, null), [birthday, train]);
  });
});

describe("what the phone keeps of the choice", () => {
  it("reads back as it was written", () => {
    const yourDay = { isOn: true, leftOut: [{ id: "1", title: "Work", account: "" }] };
    assert.deepEqual(parseYourDay({ version: yourDayVersion, ...yourDay }), { ok: true, yourDay });
  });

  it("is refused with a reason when it is something else", () => {
    const good = { version: yourDayVersion, ...yourDayOff };
    for (const [json, reason] of [
      [null, /is not an object/],
      [{ ...good, version: 2 }, /version/],
      [{ ...good, isOn: 1 }, /true or false/],
      [{ ...good, leftOut: [3] }, /leftOut\[0\]/],
      [{ ...good, leftOut: [{ id: "1", title: "Work" }] }, /leftOut\[0\]\.account/],
    ] as const) {
      const parsed = parseYourDay(json);
      assert.ok(!parsed.ok);
      assert.match(parsed.reason, reason);
    }
  });
});
