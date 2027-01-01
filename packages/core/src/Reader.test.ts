import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { type EditionBundle, paperDay, parseEditionBundle } from "./Bundle.ts";
import type { DeliveryClock } from "./Delivery.ts";
import { deliveredDate, forReader, printedNow, readerDate, retime } from "./Reader.ts";

function cutOffAt(cutoff: number): EditionBundle {
  const parsed = parseEditionBundle(
    JSON.parse(readFileSync(new URL("../fixtures/EditionBundle.json", import.meta.url), { encoding: "utf8" })),
  );
  assert.ok(parsed.ok);
  return { ...parsed.bundle, edition: { ...parsed.bundle.edition, cutoff } };
}

const sydney = { deliveryTime: "06:30", timezone: "Australia/Sydney" };
const london = { deliveryTime: "06:30", timezone: "Europe/London" };

describe("forReader", () => {
  it("dates the 18Z Edition Monday 21 December for a reader in Sydney, next delivered at 06:30 there", () => {
    const bundle = cutOffAt(Date.UTC(2026, 11, 20, 18, 5));
    const read = forReader(bundle, sydney, Date.UTC(2026, 11, 20, 19, 30));
    assert.equal(read.date, "2026-12-21");
    assert.equal(read.paper.timezone, "Australia/Sydney");
    assert.equal(read.edition.nextDelivery, Date.UTC(2026, 11, 21, 19, 30));
    assert.deepEqual(read.edition.frontPage, bundle.edition.frontPage);
  });

  it("dates a paper that stands in for an older one on the day of its cutoff, so the next one still comes", () => {
    const mondaysAndFridays = { ...london, days: [1, 5] as const };
    const read = forReader(cutOffAt(Date.UTC(2026, 11, 17, 12, 0)), mondaysAndFridays, Date.UTC(2026, 11, 14, 6, 30));
    assert.equal(read.date, "2026-12-17");
    assert.equal(read.edition.nextDelivery, Date.UTC(2026, 11, 18, 6, 30));
  });

  it("leaves the paper due later on the day a stand-in is printed", () => {
    const evenings = { deliveryTime: "18:00", timezone: "Europe/London", days: [1, 5] as const };
    const read = forReader(cutOffAt(Date.UTC(2026, 11, 18, 12, 0)), evenings, Date.UTC(2026, 11, 14, 18, 0));
    assert.equal(paperDay(read), "2026-12-18");
    assert.equal(read.date, "2026-12-17");
    assert.equal(read.edition.nextDelivery, Date.UTC(2026, 11, 18, 18, 0));
  });

  it("dates the pool's 10Z print in New York on the New York day", () => {
    const newYork = { deliveryTime: "06:30", timezone: "America/New_York" };
    assert.equal(
      forReader(cutOffAt(Date.UTC(2026, 11, 21, 10, 5)), newYork, Date.UTC(2026, 11, 21, 11, 30)).date,
      "2026-12-21",
    );
  });
});

describe("printedNow", () => {
  const print = (cutoff: number, now: number, last: string, clock: DeliveryClock = london) => {
    const bundle = printedNow(cutOffAt(cutoff), clock, { now, last });
    return { day: paperDay(bundle), date: bundle.date, next: bundle.edition.nextDelivery };
  };
  const mondays = Date.UTC(2026, 11, 21);
  const at = (hour: number, minute: number): number => mondays + (hour * 60 + minute) * 60_000;
  const tuesdays = at(24 + 6, 30);

  it("has the day's date after the day's own paper, and tomorrow's still comes", () => {
    assert.deepEqual(print(at(11, 5), at(12, 0), "2026-12-21"), {
      day: "2026-12-21",
      date: "2026-12-21",
      next: tuesdays,
    });
  });

  it("knows when it was printed, also after a new delivery time", () => {
    for (const now of [at(4, 0), at(5, 45), at(12, 0)]) {
      const printed = printedNow(cutOffAt(at(3, 5)), london, { now, last: "2026-12-22" });
      assert.equal(retime(printed, sydney).printedAt, now);
    }
  });

  it("goes by the time of printing, not by when its stories were gathered", () => {
    assert.deepEqual(print(at(6, 5), at(7, 15), "2026-12-21"), {
      day: "2026-12-21",
      date: "2026-12-21",
      next: tuesdays,
    });
  });

  it("is for the day when that day's own paper is still due, and that one still comes", () => {
    const early = print(at(3, 5), at(4, 0), "2026-12-20");
    assert.deepEqual(early, { day: "2026-12-21", date: "2026-12-20", next: at(6, 30) });
    const evenings = { deliveryTime: "18:00", timezone: "Europe/London" };
    const noon = print(at(11, 5), at(12, 0), "2026-12-20", evenings);
    assert.deepEqual(noon, { day: "2026-12-21", date: "2026-12-20", next: at(18, 0) });
  });

  it("is the day's own paper when it is printed from the same stories, just before it was due", () => {
    assert.deepEqual(print(at(5, 5), at(5, 45), "2026-12-20"), {
      day: "2026-12-21",
      date: "2026-12-21",
      next: tuesdays,
    });
    const justAfterMidnight = { deliveryTime: "00:15", timezone: "Europe/London" };
    assert.deepEqual(print(at(23, 5), at(23, 45), "2026-12-21", justAfterMidnight), {
      day: "2026-12-22",
      date: "2026-12-22",
      next: at(48, 15),
    });
  });

  it("comes between the days the reader chose", () => {
    const fridays = { ...london, days: [5] as const };
    assert.deepEqual(print(at(11, 5), at(12, 0), "2026-12-18", fridays), {
      day: "2026-12-21",
      date: "2026-12-21",
      next: at(4 * 24 + 6, 30),
    });
  });

  it("is never dated before the last paper, also after a flight west", () => {
    assert.equal(print(at(11, 5), at(12, 0), "2026-12-22").day, "2026-12-22");
  });
});

describe("retime", () => {
  it("keeps today's Edition and its date, and brings the next one at the new time", () => {
    const read = forReader(cutOffAt(Date.UTC(2026, 11, 21, 5, 5)), london, Date.UTC(2026, 11, 21, 6, 30));
    const later = retime(read, { deliveryTime: "07:15", timezone: "Europe/London" });
    assert.equal(later.date, "2026-12-21");
    assert.equal(later.edition.nextDelivery, Date.UTC(2026, 11, 22, 7, 15));
    assert.deepEqual({ ...later.edition, nextDelivery: 0 }, { ...read.edition, nextDelivery: 0 });
  });

  it("follows the phone to a new timezone for the next Edition only", () => {
    const read = forReader(cutOffAt(Date.UTC(2026, 11, 21, 5, 5)), london, Date.UTC(2026, 11, 21, 6, 30));
    const moved = retime(read, { deliveryTime: "06:30", timezone: "America/Los_Angeles" });
    assert.equal(moved.date, "2026-12-21");
    assert.equal(moved.paper.timezone, "America/Los_Angeles");
    assert.equal(moved.edition.nextDelivery, Date.UTC(2026, 11, 22, 14, 30));
  });
});

describe("a paper that already holds the stories of a delivery", () => {
  const evenings = { deliveryTime: "18:00", timezone: "Europe/London" };
  const printed = printedNow(cutOffAt(Date.UTC(2026, 11, 21, 10, 5)), evenings, {
    now: Date.UTC(2026, 11, 21, 10, 40),
    last: "2026-12-20",
  });

  it("is not late when the reader moves the delivery to before it was printed", () => {
    const moved = retime(printed, london);
    assert.equal(moved.edition.nextDelivery, Date.UTC(2026, 11, 22, 6, 30));
    assert.deepEqual([moved.date, paperDay(moved)], ["2026-12-20", "2026-12-21"]);
    assert.equal(deliveredDate(printed, london), "2026-12-21");
  });

  it("is not late after a flight east either, past a delivery on each of two days", () => {
    assert.equal(
      retime(printed, { ...evenings, timezone: "Asia/Tokyo" }).edition.nextDelivery,
      Date.UTC(2026, 11, 22, 9, 0),
    );
    const late = { ...printed, edition: { ...printed.edition, cutoff: Date.UTC(2026, 11, 21, 17, 5) } };
    const nights = { deliveryTime: "01:00", timezone: "Asia/Tokyo" };
    assert.equal(retime(late, nights).edition.nextDelivery, Date.UTC(2026, 11, 22, 16, 0));
    assert.equal(deliveredDate(late, nights), "2026-12-22");
  });

  it("still leaves the day's own paper due when the reader moves it back, or to a later hour", () => {
    assert.equal(retime(retime(printed, london), evenings).edition.nextDelivery, Date.UTC(2026, 11, 21, 18, 0));
    assert.equal(deliveredDate(printed, evenings), "2026-12-20");
    const nextHour = { deliveryTime: "12:00", timezone: "Europe/London" };
    assert.equal(retime(printed, nextHour).edition.nextDelivery, Date.UTC(2026, 11, 21, 12, 0));
  });
});

describe("readerDate", () => {
  it("is the local date of the delivery the cutoff comes with", () => {
    assert.equal(readerDate(sydney, Date.UTC(2026, 11, 20, 18, 5)), "2026-12-21");
    assert.equal(readerDate(london, Date.UTC(2026, 11, 21, 7, 5)), "2026-12-22");
  });
});
